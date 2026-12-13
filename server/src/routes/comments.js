const express = require('express')
const { createCommentController } = require('../controllers/comments')

function createCommentsRouter({
  IssueModel,
  CommentModel,
  ActivityModel,
  NotificationModel,
  UserModel,
  authenticate,
  csrf,
}) {
  const router = express.Router()
  const controller = createCommentController({
    IssueModel,
    CommentModel,
    ActivityModel,
    NotificationModel,
    UserModel,
  })

  router.get('/issues/:issueId/comments', authenticate, controller.listComments)
  router.post('/issues/:issueId/comments', authenticate, csrf.protect, controller.createComment)
  router.patch('/comments/:commentId', authenticate, csrf.protect, controller.updateComment)
  router.delete('/comments/:commentId', authenticate, csrf.protect, controller.deleteComment)

  return router
}

module.exports = createCommentsRouter
