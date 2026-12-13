const mongoose = require('mongoose')
const AppError = require('../lib/AppError')
const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const { createNotifications } = require('../lib/notificationEvents')
const {
  NEXT_TECHNICIAN_STATUS,
  validateIssueCreate,
  validateIssueId,
  validateIssueQuery,
  validateIssueUpdate,
} = require('../lib/issueValidation')

const SAFE_USER_FIELDS = 'name'
const PRIORITY_RANK = { Low: 1, Medium: 2, High: 3, Critical: 4 }

function referenceId(value) {
  return value?._id || value?.id || value || null
}

function populatedIssue(query) {
  return query
    .populate('reporter', SAFE_USER_FIELDS)
    .populate('assignedTechnician', SAFE_USER_FIELDS)
}

function buildIssueFilters(user, filters) {
  const filter = {}
  let dueDateFilter = {}
  const visibleFilter = visibleIssuesFilter(user)

  if (filters.status) filter.status = filters.status
  if (filters.priority) filter.priority = filters.priority
  if (filters.category) filter.category = filters.category
  if (filters.assignedTechnician) {
    filter.assignedTechnician = new mongoose.Types.ObjectId(filters.assignedTechnician)
  }
  if (filters.dueDate === 'none') {
    dueDateFilter = { dueDate: null }
  } else if (filters.dueDate) {
    const now = new Date()
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000)
    if (filters.dueDate === 'overdue') {
      dueDateFilter = {
        dueDate: { $lt: today },
        status: { $in: ['Open', 'In Progress'] },
      }
    } else if (filters.dueDate === 'today') {
      dueDateFilter = {
        dueDate: { $gte: today, $lt: tomorrow },
        status: { $in: ['Open', 'In Progress'] },
      }
    } else if (filters.dueDate === 'upcoming') {
      dueDateFilter = {
        dueDate: { $gte: tomorrow },
        status: { $in: ['Open', 'In Progress'] },
      }
    }
  }
  if (filters.searchExpression) {
    filter.$or = [
      { title: filters.searchExpression },
      { description: filters.searchExpression },
    ]
  }

  return combineFilters(visibleFilter, filter, dueDateFilter)
}

function prioritySortStages(sortOrder, skip, limit) {
  const branches = Object.entries(PRIORITY_RANK).map(([priority, rank]) => ({
    case: { $eq: ['$priority', priority] },
    then: rank,
  }))

  return [
    {
      $addFields: {
        priorityRank: { $switch: { branches, default: 0 } },
      },
    },
    { $sort: { priorityRank: sortOrder === 'asc' ? 1 : -1, _id: 1 } },
    { $skip: skip },
    { $limit: limit },
    { $project: { priorityRank: 0 } },
  ]
}

function createIssueController({
  IssueModel,
  UserModel,
  ActivityModel,
  NotificationModel,
}) {
  async function recordActivity(issue, actor, action, details) {
    await ActivityModel.create({
      issue: issue._id,
      actor,
      action,
      details,
    })
  }

  async function populateDocuments(documents) {
    return IssueModel.populate(documents, [
      { path: 'reporter', select: SAFE_USER_FIELDS },
      { path: 'assignedTechnician', select: SAFE_USER_FIELDS },
    ])
  }

  async function listIssues(req, res) {
    const filters = validateIssueQuery(req.query)
    const filter = buildIssueFilters(req.user, filters)
    const skip = (filters.page - 1) * filters.limit
    let issues

    if (filters.sortBy === 'priority') {
      const pipeline = prioritySortStages(filters.sortOrder, skip, filters.limit)
      pipeline.unshift({ $match: filter })
      issues = await IssueModel.aggregate(pipeline)
      issues = await populateDocuments(issues)
    } else {
      const direction = filters.sortOrder === 'asc' ? 1 : -1
      const query = IssueModel.find(filter)
        .sort({ createdAt: direction, _id: direction })
        .skip(skip)
        .limit(filters.limit)
      issues = await populatedIssue(query)
    }

    const total = await IssueModel.countDocuments(filter)
    return res.json({
      issues,
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    })
  }

  async function getSummary(req, res) {
    const visibleFilter = visibleIssuesFilter(req.user)
    const countStatus = (status) =>
      IssueModel.countDocuments(combineFilters(visibleFilter, { status }))
    const [total, open, inProgress, resolved, closed, recentIssues] = await Promise.all([
      IssueModel.countDocuments(visibleFilter),
      countStatus('Open'),
      countStatus('In Progress'),
      countStatus('Resolved'),
      countStatus('Closed'),
      populatedIssue(
        IssueModel.find(visibleFilter)
          .sort({ createdAt: -1, _id: -1 })
          .limit(5),
      ),
    ])

    return res.json({
      counts: { total, open, inProgress, resolved, closed },
      recentIssues,
    })
  }

  async function getIssue(req, res) {
    const issueId = validateIssueId(req.params.issueId)
    const issue = await populatedIssue(
      IssueModel.findOne(combineFilters(
        { _id: issueId },
        visibleIssuesFilter(req.user),
      )),
    )

    if (!issue) {
      throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
    }

    return res.json({ issue })
  }

  async function createIssue(req, res) {
    const issueData = validateIssueCreate(req.body, req.user.role)
    const issue = new IssueModel({
      ...issueData,
      reporter: req.user.id,
    })

    if (issueData.assignedTechnician) {
      const technician = await UserModel.findOne({
        _id: issueData.assignedTechnician,
        role: 'Technician',
      })
      if (!technician) {
        throw new AppError(400, 'INVALID_ASSIGNEE', 'Choose an existing Technician account.')
      }
    }

    await issue.save()
    if (issue.status === 'Resolved' || issue.status === 'Closed') {
      issue.resolvedAt = new Date()
      await issue.save()
    }
    await recordActivity(issue, req.user.id, 'issue_created', {
      status: issue.status,
      priority: issue.priority,
      dueDate: issue.dueDate ? issue.dueDate.toISOString().slice(0, 10) : null,
      tags: issue.tags || [],
      assignedTechnician: referenceId(issue.assignedTechnician)
        ? String(referenceId(issue.assignedTechnician))
        : null,
    })
    if (issue.assignedTechnician) {
      await createNotifications({
        actorId: req.user.id,
        issueId: issue._id,
        NotificationModel,
        recipientIds: [issue.assignedTechnician],
        type: 'assignment',
        UserModel,
      })
    }
    await issue.populate([
      { path: 'reporter', select: SAFE_USER_FIELDS },
      { path: 'assignedTechnician', select: SAFE_USER_FIELDS },
    ])
    return res.status(201).json({ issue })
  }

  async function updateIssue(req, res) {
    const issueId = validateIssueId(req.params.issueId)
    const changes = validateIssueUpdate(req.body, req.user.role)
    const scope = combineFilters(
      { _id: issueId },
      visibleIssuesFilter(req.user),
    )
    const issue = await IssueModel.findOne(scope)

    if (!issue) {
      throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
    }

    if (req.user.role === 'Reporter' && issue.status !== 'Open') {
      throw new AppError(409, 'ISSUE_NOT_EDITABLE', 'Only Open issues can be changed by their Reporter.')
    }

    if (req.user.role === 'Technician') {
      const nextStatus = NEXT_TECHNICIAN_STATUS[issue.status]
      if (changes.status !== nextStatus) {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          'Technicians must move assigned issues to the next status in order.',
        )
      }
    }

    if (Object.hasOwn(changes, 'assignedTechnician') && changes.assignedTechnician) {
      const technician = await UserModel.findOne({
        _id: changes.assignedTechnician,
        role: 'Technician',
      })
      if (!technician) {
        throw new AppError(400, 'INVALID_ASSIGNEE', 'Choose an existing Technician account.')
      }
    }

    const updateScope = req.user.role === 'Reporter'
      ? combineFilters(scope, { status: 'Open' })
      : req.user.role === 'Technician'
        ? combineFilters(scope, { status: issue.status })
        : scope
    const activityEvents = []
    if (Object.hasOwn(changes, 'status') && changes.status !== issue.status) {
      activityEvents.push({
        action: 'issue_status_changed',
        details: { before: issue.status, after: changes.status },
      })
      changes.resolvedAt = ['Resolved', 'Closed'].includes(changes.status)
        ? (['Resolved', 'Closed'].includes(issue.status) ? issue.resolvedAt : new Date())
        : null
    }
    if (Object.hasOwn(changes, 'priority') && changes.priority !== issue.priority) {
      activityEvents.push({
        action: 'issue_priority_changed',
        details: { before: issue.priority, after: changes.priority },
      })
    }
    if (
      Object.hasOwn(changes, 'dueDate') &&
      String(changes.dueDate || '') !== String(issue.dueDate || '')
    ) {
      activityEvents.push({
        action: 'issue_due_date_changed',
        details: {
          before: issue.dueDate ? new Date(issue.dueDate).toISOString().slice(0, 10) : null,
          after: changes.dueDate ? changes.dueDate.toISOString().slice(0, 10) : null,
        },
      })
    }
    if (
      Object.hasOwn(changes, 'tags') &&
      JSON.stringify(changes.tags) !== JSON.stringify(issue.tags || [])
    ) {
      activityEvents.push({
        action: 'issue_tags_changed',
        details: {
          before: issue.tags || [],
          after: changes.tags,
        },
      })
    }
    if (
      Object.hasOwn(changes, 'assignedTechnician') &&
      String(referenceId(changes.assignedTechnician) || '') !==
        String(referenceId(issue.assignedTechnician) || '')
    ) {
      const after = referenceId(changes.assignedTechnician)
      activityEvents.push({
        action: after ? 'issue_assigned' : 'issue_unassigned',
        details: {
          before: referenceId(issue.assignedTechnician)
            ? String(referenceId(issue.assignedTechnician))
            : null,
          after: after ? String(after) : null,
        },
      })
    }

    const updatedIssue = await IssueModel.findOneAndUpdate(
      updateScope,
      { $set: changes },
      { new: true, runValidators: true },
    )

    if (!updatedIssue) {
      throw new AppError(409, 'ISSUE_CHANGED', 'The issue changed before it could be updated.')
    }

    for (const event of activityEvents) {
      await recordActivity(updatedIssue, req.user.id, event.action, event.details)
    }
    if (activityEvents.some((event) => event.action === 'issue_status_changed')) {
      await createNotifications({
        actorId: req.user.id,
        issueId: updatedIssue._id,
        NotificationModel,
        recipientIds: [
          updatedIssue.reporter,
          updatedIssue.assignedTechnician,
        ],
        type: 'status_change',
        UserModel,
      })
    }
    if (activityEvents.some((event) => event.action === 'issue_assigned')) {
      await createNotifications({
        actorId: req.user.id,
        issueId: updatedIssue._id,
        NotificationModel,
        recipientIds: [updatedIssue.assignedTechnician],
        type: 'assignment',
        UserModel,
      })
    }

    await updatedIssue.populate([
      { path: 'reporter', select: SAFE_USER_FIELDS },
      { path: 'assignedTechnician', select: SAFE_USER_FIELDS },
    ])
    return res.json({ issue: updatedIssue })
  }

  async function deleteIssue(req, res) {
    const issueId = validateIssueId(req.params.issueId)
    const scope = combineFilters(
      { _id: issueId },
      visibleIssuesFilter(req.user),
    )
    const issue = await IssueModel.findOne(scope)

    if (!issue) {
      throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
    }

    if (req.user.role === 'Reporter' && issue.status !== 'Open') {
      throw new AppError(409, 'ISSUE_NOT_DELETABLE', 'Only Open issues can be deleted by their Reporter.')
    }

    const deleteScope = req.user.role === 'Reporter'
      ? combineFilters(scope, { status: 'Open' })
      : scope
    const result = await IssueModel.deleteOne(deleteScope)

    if (result.deletedCount !== 1) {
      throw new AppError(409, 'ISSUE_CHANGED', 'The issue changed before it could be deleted.')
    }

    return res.json({ message: 'Issue deleted successfully.' })
  }

  return {
    listIssues,
    getSummary,
    getIssue,
    createIssue,
    updateIssue,
    deleteIssue,
  }
}

module.exports = { combineFilters, createIssueController, visibleIssuesFilter }
