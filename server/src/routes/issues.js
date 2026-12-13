const express = require('express')
const { createIssueController } = require('../controllers/issues')
const requireRoles = require('../middleware/authorizeRole')

function createIssuesRouter({
  IssueModel,
  UserModel,
  ActivityModel,
  NotificationModel,
  csrf,
}) {
  const router = express.Router()
  const controller = createIssueController({
    IssueModel,
    UserModel,
    ActivityModel,
    NotificationModel,
  })

  router.get('/summary', controller.getSummary)
  router.get('/', controller.listIssues)
  router.post(
    '/',
    csrf.protect,
    requireRoles('Admin', 'Reporter'),
    controller.createIssue,
  )
  router.get('/:issueId', controller.getIssue)
  router.patch(
    '/:issueId',
    csrf.protect,
    requireRoles('Admin', 'Reporter', 'Technician'),
    controller.updateIssue,
  )
  router.delete(
    '/:issueId',
    csrf.protect,
    requireRoles('Admin', 'Reporter'),
    controller.deleteIssue,
  )

  return router
}

module.exports = createIssuesRouter
