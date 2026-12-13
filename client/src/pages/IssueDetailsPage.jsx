import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { formatDueDate, formatIssueDate, issueUserName } from '../lib/issues.js'
import { useAuth } from '../context/useAuth.js'
import IssueActivityTimeline from '../components/IssueActivityTimeline.jsx'
import IssueComments from '../components/IssueComments.jsx'

const nextTechnicianStatus = {
  Open: 'In Progress',
  'In Progress': 'Resolved',
  Resolved: 'Closed',
}

function IssueDetailsPage() {
  const { issueId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [issue, setIssue] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true
    apiRequest(`/issues/${issueId}`)
      .then(({ issue: loadedIssue }) => {
        if (isCurrent) setIssue(loadedIssue)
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

  async function updateStatus(status) {
    setError('')
    setIsUpdating(true)
    try {
      const { issue: updatedIssue } = await apiRequest(`/issues/${issueId}`, {
        method: 'PATCH',
        body: { status },
      })
      setIssue(updatedIssue)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsUpdating(false)
    }
  }

  async function deleteIssue() {
    if (!window.confirm('Delete this issue? This action cannot be undone.')) {
      return
    }

    setError('')
    setIsUpdating(true)
    try {
      await apiRequest(`/issues/${issueId}`, { method: 'DELETE' })
      navigate('/issues', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsUpdating(false)
    }
  }

  const reporterId = issue?.reporter?.id || issue?.reporter?._id
  const canManage = issue && (
    user.role === 'Admin' ||
    (user.role === 'Reporter' && String(reporterId) === String(user.id) && issue.status === 'Open')
  )
  const nextStatus = issue && nextTechnicianStatus[issue.status]

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-5xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/issues">← Back to issues</Link>
        {isLoading ? (
          <p aria-live="polite" className="mt-6 text-sm text-slate-500">Loading issue…</p>
        ) : !issue ? (
          <p aria-live="polite" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            {error || 'Issue not found.'}
          </p>
        ) : (
          <>
            <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-indigo-600">{issue.category} · {issue.priority} priority</p>
                  <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{issue.title}</h1>
                  <p className="mt-2 text-sm text-slate-500">Issue #{String(issue.id || issue._id).slice(-8)}</p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">{issue.status}</span>
              </div>

              {error && (
                <p aria-live="polite" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>
              )}

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-semibold text-slate-900">Description</h2>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{issue.description}</p>
              </div>

              <dl className="mt-6 grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5">
                <Detail label="Reported by" value={issueUserName(issue.reporter)} />
                <Detail label="Assigned technician" value={issueUserName(issue.assignedTechnician)} />
                <Detail label="Due date" value={formatDueDate(issue.dueDate)} />
                <Detail label="Created" value={formatIssueDate(issue.createdAt)} />
                <Detail label="Last updated" value={formatIssueDate(issue.updatedAt)} />
              </dl>
              {issue.tags?.length > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <h2 className="text-sm font-semibold text-slate-900">Tags</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {issue.tags.map((tag) => (
                      <li className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700" key={tag}>
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
                {canManage && (
                  <>
                    <Link className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" to={`/issues/${issue.id || issue._id}/edit`}>
                      Edit issue
                    </Link>
                    <button className="rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60" disabled={isUpdating} onClick={deleteIssue} type="button">
                      {isUpdating ? 'Working…' : 'Delete issue'}
                    </button>
                  </>
                )}
                {user.role === 'Technician' &&
                  String(issue.assignedTechnician?.id || issue.assignedTechnician?._id) === String(user.id) &&
                  nextStatus && (
                  <button className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" disabled={isUpdating} onClick={() => updateStatus(nextStatus)} type="button">
                    {isUpdating ? 'Updating…' : `Move to ${nextStatus}`}
                  </button>
                )}
              </div>
            </section>
            <IssueComments key={issue.id || issue._id} issueId={issue.id || issue._id} user={user} />
            <IssueActivityTimeline key={issue.id || issue._id} issueId={issue.id || issue._id} />
          </>
        )}
      </div>
    </main>
  )
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-slate-800">{value}</dd>
    </div>
  )
}

export default IssueDetailsPage
