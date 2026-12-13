const mongoose = require('mongoose')
const AppError = require('../lib/AppError')
const { combineFilters, visibleIssuesFilter } = require('../lib/issueAccess')
const { createNotifications } = require('../lib/notificationEvents')
const {
  validateCommentInput,
  validateCommentQuery,
  validateIssueId,
} = require('../lib/commentValidation')

function referenceId(value) {
  return value?._id || value?.id || value
}

function createCommentController({
  IssueModel,
  CommentModel,
  ActivityModel,
  NotificationModel,
  UserModel,
}) {
  async function accessibleIssue(issueId, user) {
    const id = validateIssueId(issueId)
    const issue = await IssueModel.findOne(combineFilters(
      { _id: new mongoose.Types.ObjectId(id) },
      visibleIssuesFilter(user),
    ))
    if (!issue) {
      throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
    }
    return issue
  }

  async function listComments(req, res) {
    const issue = await accessibleIssue(req.params.issueId, req.user)
    const { page, limit } = validateCommentQuery(req.query)
    const filter = { issue: issue._id }
    const [comments, total] = await Promise.all([
      CommentModel.find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'name'),
      CommentModel.countDocuments(filter),
    ])

    return res.json({
      comments,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    })
  }

  async function createComment(req, res) {
    const issue = await accessibleIssue(req.params.issueId, req.user)
    const { text } = validateCommentInput(req.body)
    const existingComments = await CommentModel.find({ issue: issue._id })
    const priorAuthors = existingComments.map((comment) => referenceId(comment.author))
    const comment = await CommentModel.create({
      issue: issue._id,
      author: req.user.id,
      text,
    })

    await ActivityModel.create({
      issue: issue._id,
      actor: req.user.id,
      action: 'comment_created',
      details: { commentId: String(comment._id) },
    })
    await createNotifications({
      actorId: req.user.id,
      issueId: issue._id,
      NotificationModel,
      recipientIds: [
        issue.reporter,
        issue.assignedTechnician,
        ...priorAuthors,
      ],
      type: 'comment',
      UserModel,
    })

    await comment.populate('author', 'name')
    return res.status(201).json({ comment })
  }

  async function findAuthorizedComment(commentId, user) {
    const comment = await CommentModel.findById(commentId)
    if (!comment) {
      throw new AppError(404, 'COMMENT_NOT_FOUND', 'The requested comment was not found.')
    }

    const issue = await accessibleIssue(String(referenceId(comment.issue)), user)
    if (user.role !== 'Admin' && String(referenceId(comment.author)) !== String(user.id)) {
      throw new AppError(404, 'COMMENT_NOT_FOUND', 'The requested comment was not found.')
    }

    return { comment, issue }
  }

  async function updateComment(req, res) {
    const { comment } = await findAuthorizedComment(req.params.commentId, req.user)
    const { text } = validateCommentInput(req.body)
    const updatedComment = await CommentModel.findOneAndUpdate(
      { _id: comment._id, issue: comment.issue },
      { $set: { text } },
      { new: true, runValidators: true },
    )

    if (!updatedComment) {
      throw new AppError(404, 'COMMENT_NOT_FOUND', 'The requested comment was not found.')
    }

    await ActivityModel.create({
      issue: comment.issue,
      actor: req.user.id,
      action: 'comment_edited',
      details: { commentId: String(comment._id) },
    })

    await updatedComment.populate('author', 'name')
    return res.json({ comment: updatedComment })
  }

  async function deleteComment(req, res) {
    const { comment } = await findAuthorizedComment(req.params.commentId, req.user)
    const result = await CommentModel.deleteOne({
      _id: comment._id,
      issue: comment.issue,
    })
    if (result.deletedCount !== 1) {
      throw new AppError(404, 'COMMENT_NOT_FOUND', 'The requested comment was not found.')
    }

    await ActivityModel.create({
      issue: comment.issue,
      actor: req.user.id,
      action: 'comment_deleted',
      details: { commentId: String(comment._id) },
    })
    return res.json({ message: 'Comment deleted successfully.' })
  }

  return { listComments, createComment, updateComment, deleteComment }
}

module.exports = { createCommentController }
