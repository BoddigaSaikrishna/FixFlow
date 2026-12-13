const bcrypt = require('bcryptjs')
const express = require('express')
const AppError = require('../lib/AppError')
const { toPublicUser } = require('../lib/userSerialization')
const { USER_ROLES, validateUserInput } = require('../lib/userValidation')
const {
  validateNotificationPreferences,
  validateProfileInput,
} = require('../lib/userSettingsValidation')
const requireRoles = require('../middleware/authorizeRole')

const ADMIN_ROLE_LOCK_ID = 'admin-role-updates'

function createUsersRouter({ UserModel, AdminRoleLockModel, csrf }) {
  const router = express.Router()

  router.get('/me', (req, res) => {
    res.json({ user: req.user })
  })

  router.patch('/me/profile', csrf.protect, async (req, res) => {
    const profile = validateProfileInput(req.body)
    const user = await UserModel.findById(req.user.id)
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'The requested user was not found.')
    }
    user.name = profile.name
    await user.save()
    return res.json({ user: toPublicUser(user) })
  })

  router.patch('/me/notification-preferences', csrf.protect, async (req, res) => {
    const notificationPreferences = validateNotificationPreferences(req.body)
    const user = await UserModel.findById(req.user.id)
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'The requested user was not found.')
    }
    user.notificationPreferences = notificationPreferences
    await user.save()
    return res.json({ user: toPublicUser(user) })
  })

  async function updateUserRole(userId, role) {
    try {
      await AdminRoleLockModel.updateOne(
        { _id: ADMIN_ROLE_LOCK_ID },
        { $setOnInsert: { version: 0 } },
        { upsert: true },
      )
    } catch (error) {
      if (error.code !== 11000) {
        throw error
      }
    }

    const session = await UserModel.db.startSession()
    let updatedUser

    try {
      await session.withTransaction(async () => {
        // A shared write serializes role changes across API instances.
        await AdminRoleLockModel.updateOne(
          { _id: ADMIN_ROLE_LOCK_ID },
          { $inc: { version: 1 } },
          { session },
        )

        const user = await UserModel.findById(userId).session(session)

        if (!user) {
          throw new AppError(404, 'USER_NOT_FOUND', 'The requested user was not found.')
        }

        if (user.role === 'Admin' && role !== 'Admin') {
          const adminCount = await UserModel.countDocuments({ role: 'Admin' }).session(session)

          if (adminCount <= 1) {
            throw new AppError(409, 'LAST_ADMIN', 'The last Admin cannot be demoted.')
          }
        }

        user.role = role
        await user.save({ session })
        updatedUser = user
      })
    } finally {
      await session.endSession()
    }

    return updatedUser
  }

  router.get('/', requireRoles('Admin'), async (_req, res) => {
    const users = await UserModel.find({}).sort({ createdAt: -1 })
    res.json({ users: users.map(toPublicUser) })
  })

  router.post('/', csrf.protect, requireRoles('Admin'), async (req, res) => {
    const { name, email, password, role } = validateUserInput(req.body, {
      allowRole: true,
    })
    const existing = await UserModel.findOne({ email })

    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await UserModel.create({
      name,
      email,
      password: passwordHash,
      role,
    })

    res.status(201).json({ user: toPublicUser(user) })
  })

  router.patch('/:userId/role', csrf.protect, requireRoles('Admin'), async (req, res) => {
    const { role } = req.body || {}

    if (!USER_ROLES.includes(role)) {
      throw new AppError(400, 'INVALID_ROLE', 'Choose a supported user role.')
    }

    const user = await updateUserRole(req.params.userId, role)
    res.json({ user: toPublicUser(user) })
  })

  return router
}

module.exports = createUsersRouter
