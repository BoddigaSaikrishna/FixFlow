const mongoose = require('mongoose')
const {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} = require('../lib/issueValidation')

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },
    category: {
      type: String,
      enum: ISSUE_CATEGORIES,
      required: true,
    },
    priority: {
      type: String,
      enum: ISSUE_PRIORITIES,
      required: true,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      required: true,
      default: 'Open',
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTechnician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    tags: {
      type: [String],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

issueSchema.index({ reporter: 1, createdAt: -1 })
issueSchema.index({ assignedTechnician: 1, createdAt: -1 })
issueSchema.index({ status: 1, category: 1, priority: 1, createdAt: -1 })
issueSchema.index({ dueDate: 1, status: 1 })

module.exports = mongoose.models.Issue || mongoose.model('Issue', issueSchema)
