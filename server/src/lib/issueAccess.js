const mongoose = require('mongoose')
const AppError = require('./AppError')

function visibleIssuesFilter(user) {
  if (user.role === 'Admin') {
    return {}
  }
  if (user.role === 'Reporter') {
    return { reporter: new mongoose.Types.ObjectId(user.id) }
  }
  if (user.role === 'Technician') {
    return { assignedTechnician: new mongoose.Types.ObjectId(user.id) }
  }

  throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view issues.')
}

function combineFilters(...filters) {
  const nonEmpty = filters.filter((filter) => Object.keys(filter).length > 0)
  if (nonEmpty.length === 0) {
    return {}
  }
  if (nonEmpty.length === 1) {
    return nonEmpty[0]
  }
  return { $and: nonEmpty }
}

module.exports = { combineFilters, visibleIssuesFilter }
