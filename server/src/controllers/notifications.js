const mongoose = require('mongoose')
const AppError = require('../lib/AppError')
const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const {
  validateNotificationId,
  validateNotificationQuery,
} = require('../lib/notificationValidation')

function createNotificationController({ IssueModel, NotificationModel }) {
  async function notificationFilter(user) {
    const visibleIssues = await IssueModel.find(visibleIssuesFilter(user)).select('_id')
    return {
      recipient: user.id,
      issue: {
        $in: visibleIssues.map((issue) => issue._id || issue.id),
      },
    }
  }

  async function pageIssues(records, user) {
    if (records.length === 0) return new Map()
    const issueIds = [...new Set(records.map((record) => String(record.issue)))]
      .map((id) => new mongoose.Types.ObjectId(id))
    const issues = await IssueModel.find(combineFilters(
      { _id: { $in: issueIds } },
      visibleIssuesFilter(user),
    ))
    return new Map(issues.map((issue) => [
      String(issue._id || issue.id),
      issue,
    ]))
  }

  function serializeNotification(record, issue) {
    return {
      id: String(record._id || record.id),
      type: record.type,
      issueId: String(issue._id || issue.id),
      issueTitle: issue.title,
      readAt: record.readAt || null,
      createdAt: record.createdAt,
    }
  }

  async function listNotifications(req, res) {
    const { page, limit } = validateNotificationQuery(req.query)
    const filter = await notificationFilter(req.user)
    const start = (page - 1) * limit
    const [records, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(start)
        .limit(limit),
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({ ...filter, readAt: null }),
    ])
    const issuesById = await pageIssues(records, req.user)
    const notifications = records
      .filter((record) => issuesById.has(String(record.issue)))
      .map((record) => serializeNotification(
        record,
        issuesById.get(String(record.issue)),
      ))

    return res.json({
      notifications,
      unreadCount,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    })
  }

  async function markNotificationRead(req, res) {
    const id = validateNotificationId(req.params.notificationId)
    const notification = await NotificationModel.findById(id)
    if (!notification || String(notification.recipient) !== String(req.user.id)) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'The requested notification was not found.')
    }

    const issue = await IssueModel.findOne(combineFilters(
      { _id: notification.issue },
      visibleIssuesFilter(req.user),
    ))
    if (!issue) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'The requested notification was not found.')
    }

    const updated = await NotificationModel.findOneAndUpdate(
      { _id: id, recipient: req.user.id },
      { $set: { readAt: notification.readAt || new Date() } },
      { new: true },
    )
    return res.json({
      notification: serializeNotification(updated, issue),
    })
  }

  async function markAllNotificationsRead(req, res) {
    const filter = await notificationFilter(req.user)
    const readAt = new Date()
    const result = await NotificationModel.updateMany(
      { ...filter, readAt: null },
      { $set: { readAt } },
    )

    return res.json({ updated: result.modifiedCount ?? result.nModified ?? 0 })
  }

  return { listNotifications, markAllNotificationsRead, markNotificationRead }
}

module.exports = { createNotificationController }
