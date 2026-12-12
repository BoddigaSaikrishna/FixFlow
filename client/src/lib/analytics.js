import { issueCategories, issuePriorities, issueStatuses } from './issues.js'

export function defaultAnalyticsFilters() {
  const today = new Date()
  const to = today.toISOString().slice(0, 10)
  const fromDate = new Date(today)
  fromDate.setUTCDate(fromDate.getUTCDate() - 29)

  return {
    from: fromDate.toISOString().slice(0, 10),
    to,
    status: '',
    priority: '',
    category: '',
    assignedTechnician: '',
  }
}

export function analyticsQuery(filters) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }
  return params.toString()
}

export { issueCategories, issuePriorities, issueStatuses }
