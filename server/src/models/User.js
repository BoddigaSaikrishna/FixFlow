const mongoose = require('mongoose')
const { USER_ROLES } = require('../lib/userValidation')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      default: 'Reporter',
    },
    notificationPreferences: {
      assignments: { type: Boolean, default: true },
      statusChanges: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    toJSON: {
      transform(_document, value) {
        delete value.password
        delete value.__v
        return value
      },
    },
  },
)

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
