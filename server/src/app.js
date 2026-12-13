const cors = require('cors')
const cookieParser = require('cookie-parser')
const express = require('express')
const { getAuthConfig } = require('./config/authConfig')
const AdminRoleLockModel = require('./models/AdminRoleLock')
const ActivityModel = require('./models/Activity')
const CommentModel = require('./models/Comment')
const IssueModel = require('./models/Issue')
const UserModel = require('./models/User')
const NotificationModel = require('./models/Notification')
const { createAuthenticate } = require('./middleware/authenticate')
const { attachCsrfSession, createCsrfProtection } = require('./middleware/csrfProtection')
const errorHandler = require('./middleware/errorHandler')
const requireAllowedOrigin = require('./middleware/requireOrigin')
const createAuthRouter = require('./routes/auth')
const createActivityRouter = require('./routes/activity')
const createAnalyticsRouter = require('./routes/analytics')
const createCommentsRouter = require('./routes/comments')
const healthRoute = require('./routes/health')
const createIssuesRouter = require('./routes/issues')
const createUsersRouter = require('./routes/users')
const createTeamRouter = require('./routes/team')
const createNotificationsRouter = require('./routes/notifications')
const createSearchRouter = require('./routes/search')

function createApp({
  User = UserModel,
  AdminRoleLock = AdminRoleLockModel,
  Activity = ActivityModel,
  Comment = CommentModel,
  Issue = IssueModel,
  Notification = NotificationModel,
  config = getAuthConfig(),
} = {}) {
  const app = express()
  const csrf = createCsrfProtection(config)
  const allowedOrigins = new Set(config.clientOrigins)
  const authenticate = createAuthenticate({
    UserModel: User,
    config,
  })

  app.use(
    cors({
      origin(origin, callback) {
        callback(null, Boolean(origin && allowedOrigins.has(origin)))
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  )
  app.use(cookieParser())
  app.use(express.json({ limit: '10kb' }))
  app.use(attachCsrfSession)
  app.use(requireAllowedOrigin(config.clientOrigins))
  app.use(
    '/api/auth',
    createAuthRouter({
      UserModel: User,
      config,
      csrf,
    }),
  )
  app.use(
    '/api/users',
    authenticate,
    createUsersRouter({ UserModel: User, AdminRoleLockModel: AdminRoleLock, csrf }),
  )
  app.use(
    '/api/issues',
    authenticate,
    createIssuesRouter({
      IssueModel: Issue,
      UserModel: User,
      ActivityModel: Activity,
      NotificationModel: Notification,
      csrf,
    }),
  )
  app.use(
    '/api',
    createCommentsRouter({
      IssueModel: Issue,
      CommentModel: Comment,
      ActivityModel: Activity,
      NotificationModel: Notification,
      UserModel: User,
      authenticate,
      csrf,
    }),
  )
  app.use(
    '/api',
    createActivityRouter({
      IssueModel: Issue,
      ActivityModel: Activity,
      authenticate,
    }),
  )
  app.use(
    '/api',
    createAnalyticsRouter({
      IssueModel: Issue,
      UserModel: User,
      authenticate,
    }),
  )
  app.use(
    '/api',
    createTeamRouter({
      IssueModel: Issue,
      UserModel: User,
      authenticate,
    }),
  )
  app.use(
    '/api',
    createNotificationsRouter({
      IssueModel: Issue,
      NotificationModel: Notification,
      authenticate,
      csrf,
    }),
  )
  app.use(
    '/api/search',
    authenticate,
    createSearchRouter({ IssueModel: Issue, UserModel: User }),
  )
  app.use('/api', healthRoute)
  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } })
  })
  app.use(errorHandler)

  return app
}

module.exports = { createApp }
