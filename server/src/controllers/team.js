const { visibleIssuesFilter } = require('../lib/issueAccess')

function createTeamController({ IssueModel, UserModel }) {
  async function getTeam(req, res) {
    const [users, issueCounts] = await Promise.all([
      UserModel.find({}).sort({ name: 1 }),
      IssueModel.aggregate([
        { $match: visibleIssuesFilter(req.user) },
        {
          $group: {
            _id: '$assignedTechnician',
            assignedIssues: { $sum: 1 },
            resolvedIssues: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
            closedIssues: {
              $sum: { $cond: [{ $eq: ['$status', 'Closed'] }, 1, 0] },
            },
          },
        },
      ]),
    ])
    const countsByUser = new Map(
      issueCounts
        .filter((entry) => entry._id != null)
        .map((entry) => [String(entry._id), entry]),
    )
    const team = users.map((user) => {
      const id = String(user._id || user.id)
      const counts = countsByUser.get(id)
      return {
        id,
        name: user.name,
        role: user.role,
        assignedIssues: counts?.assignedIssues || 0,
        completedIssues: (counts?.resolvedIssues || 0) + (counts?.closedIssues || 0),
      }
    })

    return res.json({ team })
  }

  return { getTeam }
}

module.exports = { createTeamController }
