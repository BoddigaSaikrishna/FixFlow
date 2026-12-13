import { Link } from 'react-router-dom'
import { formatDueDate, formatIssueDate, issueUserName } from '../lib/issues.js'

function PriorityBadge({ priority }) {
  const styles = {
    Critical: 'bg-rose-50 text-rose-700 ring-rose-200',
    High: 'bg-orange-50 text-orange-700 ring-orange-200',
    Low: 'bg-slate-100 text-slate-600 ring-slate-200',
    Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
        styles[priority] ?? styles.Low
      }`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {priority}
    </span>
  )
}

function StatusBadge({ status }) {
  const styles = {
    'In Progress': 'bg-blue-50 text-blue-700 ring-blue-200',
    Open: 'bg-violet-50 text-violet-700 ring-violet-200',
    Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    Closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
        styles[status] ?? styles.Open
      }`}
    >
      {status}
    </span>
  )
}

function IssueTable({ issues, isLoading = false, searchQuery = '' }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-200/40">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80">
              <th
                className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Issue
              </th>
              <th
                className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Priority
              </th>
              <th
                className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Status
              </th>
              <th
                className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Assignee
              </th>
              <th
                className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Due date
              </th>
              <th
                className="px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400"
                scope="col"
              >
                Updated
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && (
              <tr>
                <td className="px-5 py-12 text-center text-sm text-slate-500" colSpan="6">
                  Loading issues…
                </td>
              </tr>
            )}
            {!isLoading && issues.map((issue) => (
              <tr
                className="transition-colors hover:bg-slate-50/70"
                key={issue.id || issue._id}
              >
                <td className="px-5 py-4">
                  <Link className="block" to={`/issues/${issue.id || issue._id}`}>
                    <p className="max-w-[240px] truncate text-sm font-semibold text-slate-800 hover:text-indigo-700">
                      {issue.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      #{String(issue.id || issue._id).slice(-8)} <span className="px-1">·</span> {issue.category}
                    </p>
                    {issue.tags?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {issue.tags.map((tag) => (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600" key={tag}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                </td>
                <td className="px-4 py-4">
                  <PriorityBadge priority={issue.priority} />
                </td>
                <td className="px-4 py-4">
                  <StatusBadge status={issue.status} />
                </td>
                <td className="px-4 py-4">
                  <span className="whitespace-nowrap text-xs font-medium text-slate-600">
                    {issueUserName(issue.assignedTechnician)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">
                  {formatDueDate(issue.dueDate)}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">
                  {formatIssueDate(issue.updatedAt)}
                </td>
              </tr>
            ))}
            {!isLoading && issues.length === 0 && (
              <tr>
                <td
                  className="px-5 py-12 text-center text-sm text-slate-500"
                  colSpan="6"
                >
                  {searchQuery
                    ? <>No issues match &ldquo;{searchQuery}&rdquo;.</>
                    : 'No recent issues yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5">
        <p className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-700">{isLoading ? '…' : issues.length}</span>{' '}
          issues
        </p>
        <span className="text-xs font-medium text-indigo-600">
          {isLoading ? 'Updating…' : 'Role-scoped issue data'}
        </span>
      </div>
    </div>
  )
}

export default IssueTable
