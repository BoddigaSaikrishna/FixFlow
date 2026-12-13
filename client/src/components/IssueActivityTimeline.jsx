import { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api.js'
import { formatDueDate, formatIssueDate } from '../lib/issues.js'

const descriptions = {
  issue_created: 'created this issue',
  issue_status_changed: 'changed the issue status',
  issue_priority_changed: 'changed the priority',
  issue_due_date_changed: 'changed the due date',
  issue_tags_changed: 'updated the tags',
  issue_assigned: 'assigned a Technician',
  issue_unassigned: 'removed the Technician assignment',
  comment_created: 'added a comment',
  comment_edited: 'edited a comment',
  comment_deleted: 'deleted a comment',
}

function activityDetail(activity) {
  if (activity.action === 'issue_status_changed') {
    return `${activity.details.before} → ${activity.details.after}`
  }
  if (activity.action === 'issue_priority_changed') {
    return `${activity.details.before} → ${activity.details.after}`
  }
  if (activity.action === 'issue_due_date_changed') {
    return `${formatDueDate(activity.details.before)} → ${formatDueDate(activity.details.after)}`
  }
  if (activity.action === 'issue_tags_changed') {
    const before = activity.details.before.join(', ') || 'No tags'
    const after = activity.details.after.join(', ') || 'No tags'
    return `${before} → ${after}`
  }
  return ''
}

function IssueActivityTimeline({ issueId }) {
  const [activities, setActivities] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true
    apiRequest(`/issues/${issueId}/activity?limit=100`)
      .then(({ activities: loadedActivities }) => {
        if (isCurrent) setActivities(loadedActivities)
      })
      .catch((requestError) => {
        if (isCurrent) setError(requestError.message)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [issueId])

  return (
    <section aria-labelledby="issue-activity-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900" id="issue-activity-title">Activity</h2>
        <p className="mt-1 text-sm text-slate-500">A history of changes recorded by FixFlow.</p>
      </div>

      {error && (
        <p aria-live="polite" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
      {isLoading ? (
        <p aria-live="polite" className="mt-5 text-sm text-slate-500">Loading activity…</p>
      ) : error ? null : (
        activities.length === 0 ? (
          <p className="mt-5 text-sm text-slate-500">No activity has been recorded yet.</p>
        ) : (
          <ol className="mt-5 space-y-0">
            {activities.map((activity, index) => (
              <li className="relative flex gap-3 pb-5 last:pb-0" key={activity.id || activity._id}>
                {index < activities.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[5px] top-3 w-px bg-slate-200" />}
                <span aria-hidden="true" className="relative mt-1.5 size-3 shrink-0 rounded-full border-2 border-indigo-500 bg-white" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">{activity.actor?.name || 'FixFlow user'}</span>
                    {' '}
                    {descriptions[activity.action] || 'updated this issue'}
                  </p>
                  {activityDetail(activity) && <p className="mt-1 text-xs text-slate-500">{activityDetail(activity)}</p>}
                  <time className="mt-1 block text-xs text-slate-400" dateTime={activity.createdAt}>
                    {formatIssueDate(activity.createdAt)}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )
      )}
    </section>
  )
}

export default IssueActivityTimeline
