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

export function issueUserName(user) {
  return user?.name || 'Unassigned'
}
