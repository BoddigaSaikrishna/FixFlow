export const issueCategories = [
  'Climate control',
  'Plumbing',
  'Electrical',
  'Access & safety',
  'Fire & safety',
  'Other',
]

export const issuePriorities = ['Low', 'Medium', 'High', 'Critical']
export const issueStatuses = ['Open', 'In Progress', 'Resolved', 'Closed']

export function formatIssueDate(value) {
  if (!value) {
    return '—'
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function formatDueDate(value) {
  if (!value) return '—'
  const dateOnly = typeof value === 'string'
    ? value.slice(0, 10)
    : new Date(value).toISOString().slice(0, 10)
  const localMidday = new Date(`${dateOnly}T12:00:00`)
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(localMidday)
}

export function issueUserName(user) {
  return user?.name || 'Unassigned'
}
