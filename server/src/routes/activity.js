const express = require('express')
const { createActivityController } = require('../controllers/activity')

function createActivityRouter({ IssueModel, ActivityModel, authenticate }) {
  const router = express.Router()
  const controller = createActivityController({ IssueModel, ActivityModel })
  router.get('/issues/:issueId/activity', authenticate, controller.listActivity)
  return router
}

module.exports = createActivityRouter
