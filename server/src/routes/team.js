const express = require('express')
const { createTeamController } = require('../controllers/team')

function createTeamRouter({ IssueModel, UserModel, authenticate }) {
  const router = express.Router()
  const controller = createTeamController({ IssueModel, UserModel })

  router.get('/team', authenticate, controller.getTeam)
  return router
}

module.exports = createTeamRouter
