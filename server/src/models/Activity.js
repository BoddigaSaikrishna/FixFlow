const mongoose = require('mongoose')

const ACTIVITY_ACTIONS = Object.freeze([
  'issue_created',
  'issue_status_changed',
  'issue_priority_changed',
  'issue_assigned',
  'issue_unassigned',
  'comment_created',
  'comment_edited',
  'comment_deleted',
])

const activitySchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
)

activitySchema.index({ issue: 1, createdAt: 1, _id: 1 })

module.exports = mongoose.models.Activity || mongoose.model('Activity', activitySchema)
module.exports.ACTIVITY_ACTIONS = ACTIVITY_ACTIONS
