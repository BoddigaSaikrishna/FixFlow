const express = require('express')
const { createSearchController } = require('../controllers/search')

function createSearchRouter({ IssueModel, UserModel }) {
  const router = express.Router()
  const controller = createSearchController({ IssueModel, UserModel })

  router.get('/', controller.search)
  return router
}

module.exports = createSearchRouter
