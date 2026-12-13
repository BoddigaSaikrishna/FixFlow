const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const { validateSearchQuery } = require('../lib/searchValidation')

const SEARCH_RESULT_LIMIT = 10

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createSearchController({ IssueModel, UserModel }) {
  async function search(req, res) {
    const query = validateSearchQuery(req.query)
    if (!query) {
      return res.json({ query, issues: [], users: [] })
    }

    const escaped = escapeRegExp(query)
    const searchExpression = new RegExp(escaped, 'i')
    const issueTerms = [
      { title: searchExpression },
      { description: searchExpression },
    ]

    if (/^[a-f\d]{4,24}$/i.test(query)) {
      issueTerms.push({
        $expr: {
          $regexMatch: {
            input: { $toString: '$_id' },
            regex: escaped,
            options: 'i',
          },
        },
      })
    }

    const [issues, users] = await Promise.all([
      IssueModel.find(combineFilters(
        visibleIssuesFilter(req.user),
        { $or: issueTerms },
      ))
        .sort({ updatedAt: -1, _id: -1 })
        .limit(SEARCH_RESULT_LIMIT),
      UserModel.find({ name: searchExpression })
        .sort({ name: 1, _id: 1 })
        .limit(SEARCH_RESULT_LIMIT),
    ])

    return res.json({
      query,
      issues: issues.map((issue) => ({
        id: String(issue._id || issue.id),
        title: issue.title,
        status: issue.status,
        priority: issue.priority,
      })),
      users: users.map((user) => ({
        id: String(user._id || user.id),
        name: user.name,
        role: user.role,
      })),
    })
  }

  return { search }
}

module.exports = { createSearchController }
