const mongoose = require('mongoose')

const NOTIFICATION_TYPES = Object.freeze(['assignment', 'status_change', 'comment'])

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 })
notificationSchema.index({ issue: 1, recipient: 1, createdAt: -1 })
notificationSchema.index({ recipient: 1, issue: 1, readAt: 1, createdAt: -1 })

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES
