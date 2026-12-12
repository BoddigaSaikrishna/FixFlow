const express = require('express')
const { createAnalyticsController } = require('../controllers/analytics')

function createAnalyticsRouter({ IssueModel, UserModel, authenticate }) {
  const router = express.Router()
  const controller = createAnalyticsController({ IssueModel, UserModel })

  router.get('/analytics/summary', authenticate, controller.getSummary)
  router.get('/analytics/distributions', authenticate, controller.getDistributions)
  router.get('/analytics/trends', authenticate, controller.getTrends)
  router.get('/analytics/workload', authenticate, controller.getWorkload)
  router.get('/reports/issues.csv', authenticate, controller.exportCsv)

  return router
}

module.exports = createAnalyticsRouter
