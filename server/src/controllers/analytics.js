const mongoose = require('mongoose')
const AppError = require('../lib/AppError')
const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const {
  EXPORT_ROW_LIMIT,
  validateAnalyticsQuery,
} = require('../lib/analyticsValidation')
const { toCsv } = require('../lib/csv')
const {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} = require('../lib/issueValidation')

function buildAnalyticsFilter(user, filters) {
  if (filters.assignedTechnician && user.role !== 'Admin') {
    throw new AppError(403, 'FORBIDDEN', 'Only Admins may filter reports by Technician.')
  }

  const filter = {}
  if (filters.status) filter.status = filters.status
  if (filters.priority) filter.priority = filters.priority
  if (filters.category) filter.category = filters.category
  if (filters.assignedTechnician) {
    filter.assignedTechnician = new mongoose.Types.ObjectId(filters.assignedTechnician)
  }
  return combineFilters(visibleIssuesFilter(user), filter)
}

function dateRangeCondition(field, filters) {
  return {
    [field]: {
      $gte: filters.from,
      $lt: filters.endExclusive,
    },
  }
}

function countIf(condition) {
  return { $sum: { $cond: [condition, 1, 0] } }
}

function createAnalyticsController({ IssueModel, UserModel }) {
  async function getSummary(req, res) {
    const filters = validateAnalyticsQuery(req.query)
    const match = buildAnalyticsFilter(req.user, filters)
    const assignedToMe = req.user.role === 'Technician'
      ? new mongoose.Types.ObjectId(req.user.id)
      : null
    const [summary = {}] = await IssueModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: countIf({ $eq: ['$status', 'Open'] }),
          inProgress: countIf({ $eq: ['$status', 'In Progress'] }),
          resolved: countIf({ $eq: ['$status', 'Resolved'] }),
          closed: countIf({ $eq: ['$status', 'Closed'] }),
          highPriority: countIf({ $eq: ['$priority', 'High'] }),
          criticalPriority: countIf({ $eq: ['$priority', 'Critical'] }),
          createdInPeriod: countIf({
            $and: [
              { $gte: ['$createdAt', filters.from] },
              { $lt: ['$createdAt', filters.endExclusive] },
            ],
          }),
          assignedToMe: assignedToMe
            ? countIf({ $eq: ['$assignedTechnician', assignedToMe] })
            : { $sum: 0 },
        },
      },
    ])

    return res.json({
      from: filters.from.toISOString().slice(0, 10),
      to: filters.to.toISOString().slice(0, 10),
      counts: {
        total: summary.total || 0,
        open: summary.open || 0,
        inProgress: summary.inProgress || 0,
        resolved: summary.resolved || 0,
        closed: summary.closed || 0,
        highPriority: summary.highPriority || 0,
        criticalPriority: summary.criticalPriority || 0,
        highAndCritical: (summary.highPriority || 0) + (summary.criticalPriority || 0),
        assignedToMe: summary.assignedToMe || 0,
        createdInPeriod: summary.createdInPeriod || 0,
      },
    })
  }

  async function getDistributions(req, res) {
    const filters = validateAnalyticsQuery(req.query)
    const match = combineFilters(
      buildAnalyticsFilter(req.user, filters),
      dateRangeCondition('createdAt', filters),
    )

    async function distribution(field) {
      return IssueModel.aggregate([
        { $match: match },
        { $group: { _id: `$${field}`, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
    }

    const [statuses, priorities, categories] = await Promise.all([
      distribution('status'),
      distribution('priority'),
      distribution('category'),
    ])

    return res.json({
      statuses: fillBuckets(ISSUE_STATUSES, statuses),
      priorities: fillBuckets(ISSUE_PRIORITIES, priorities),
      categories: fillBuckets(ISSUE_CATEGORIES, categories),
    })
  }

  async function getTrends(req, res) {
    const filters = validateAnalyticsQuery(req.query)
    const baseMatch = buildAnalyticsFilter(req.user, filters)

    async function trend(field) {
      const match = combineFilters(baseMatch, dateRangeCondition(field, filters))
      return IssueModel.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: `$${field}`,
                timezone: 'UTC',
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
    }

    const [created, resolved] = await Promise.all([
      trend('createdAt'),
      trend('resolvedAt'),
    ])
    return res.json({ created, resolved })
  }

  async function getWorkload(req, res) {
    const filters = validateAnalyticsQuery(req.query)
    const match = combineFilters(
      buildAnalyticsFilter(req.user, filters),
      dateRangeCondition('createdAt', filters),
    )
    const grouped = await IssueModel.aggregate([
      { $match: match },
      { $group: { _id: '$assignedTechnician', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ])
    const technicians = await UserModel.find({ role: 'Technician' })
    const names = new Map(technicians.map((user) => [String(user._id || user.id), user.name]))
    const counts = new Map(grouped.map((entry) => [
      entry._id == null ? null : String(entry._id),
      entry.count,
    ]))
    const workload = grouped.map((entry) => ({
      technicianId: entry._id == null ? null : String(entry._id),
      technicianName: entry._id == null
        ? 'Unassigned'
        : names.get(String(entry._id)) || 'Technician',
      count: entry.count,
    }))

    if (req.user.role === 'Admin') {
      for (const user of technicians) {
        const id = String(user._id || user.id)
        if (!counts.has(id)) {
          workload.push({ technicianId: id, technicianName: user.name, count: 0 })
        }
      }
    }

    return res.json({ workload })
  }

  async function exportCsv(req, res) {
    const filters = validateAnalyticsQuery(req.query)
    const match = combineFilters(
      buildAnalyticsFilter(req.user, filters),
      dateRangeCondition('createdAt', filters),
    )
    const documents = await IssueModel.find(match)
      .sort({ createdAt: -1, _id: -1 })
      .limit(EXPORT_ROW_LIMIT + 1)
      .populate('reporter', 'name')
      .populate('assignedTechnician', 'name')
    const truncated = documents.length > EXPORT_ROW_LIMIT
    const rows = [
      [
        'Issue ID',
        'Title',
        'Description',
        'Category',
        'Priority',
        'Status',
        'Reporter',
        'Assigned Technician',
        'Due Date',
        'Tags',
        'Created At',
        'Updated At',
        'Resolved At',
      ],
      ...documents.slice(0, EXPORT_ROW_LIMIT).map((issue) => [
        String(issue._id || issue.id),
        issue.title,
        issue.description,
        issue.category,
        issue.priority,
        issue.status,
        issue.reporter?.name,
        issue.assignedTechnician?.name,
        issue.dueDate?.toISOString?.().slice(0, 10) || issue.dueDate,
        (issue.tags || []).join('; '),
        issue.createdAt?.toISOString?.() || issue.createdAt,
        issue.updatedAt?.toISOString?.() || issue.updatedAt,
        issue.resolvedAt?.toISOString?.() || issue.resolvedAt,
      ]),
    ]

    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', 'attachment; filename="fixflow-issues.csv"')
    res.set('X-Export-Limit', String(EXPORT_ROW_LIMIT))
    if (truncated) {
      res.set('X-Export-Truncated', 'true')
    }
    return res.send(toCsv(rows))
  }

  return { getSummary, getDistributions, getTrends, getWorkload, exportCsv }
}

function fillBuckets(keys, values) {
  const counts = new Map(values.map((value) => [value._id, value.count]))
  return keys.map((key) => ({ key, count: counts.get(key) || 0 }))
}

module.exports = { buildAnalyticsFilter, createAnalyticsController, fillBuckets }
