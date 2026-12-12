const mongoose = require('mongoose')
const AppError = require('../lib/AppError')
const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const { validateActivityQuery, validateIssueId } = require('../lib/activityValidation')

function createActivityController({ IssueModel, ActivityModel }) {
  async function listActivity(req, res) {
    const issueId = validateIssueId(req.params.issueId)
    const issue = await IssueModel.findOne(combineFilters(
      { _id: new mongoose.Types.ObjectId(issueId) },
      visibleIssuesFilter(req.user),
    ))
    if (!issue) {
      throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
    }

    const { page, limit } = validateActivityQuery(req.query)
    const filter = { issue: issue._id }
    const [activities, total] = await Promise.all([
      ActivityModel.find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('actor', 'name'),
      ActivityModel.countDocuments(filter),
    ])

    return res.json({
      activities,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    })
  }

  return { listActivity }
}

module.exports = { createActivityController }
