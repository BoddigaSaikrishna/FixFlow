const mongoose = require('mongoose')

const adminRoleLockSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    version: { type: Number, default: 0 },
  },
  { collection: 'admin_role_locks' },
)

module.exports =
  mongoose.models.AdminRoleLock ||
  mongoose.model('AdminRoleLock', adminRoleLockSchema)
