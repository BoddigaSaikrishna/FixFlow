const express = require('express')
const { createNotificationController } = require('../controllers/notifications')

function createNotificationsRouter({ IssueModel, NotificationModel, authenticate, csrf }) {
  const router = express.Router()
  const controller = createNotificationController({ IssueModel, NotificationModel })

  router.get('/notifications', authenticate, controller.listNotifications)
  router.patch(
    '/notifications/read-all',
    authenticate,
    csrf.protect,
    controller.markAllNotificationsRead,
  )
  router.patch(
    '/notifications/:notificationId/read',
    authenticate,
    csrf.protect,
    controller.markNotificationRead,
  )

  return router
}

module.exports = createNotificationsRouter
