import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import IssueTable from '../components/IssueTable.jsx'
import { useAuth } from '../context/useAuth.js'
import { apiRequest } from '../lib/api.js'
import { issueCategories, issuePriorities, issueStatuses } from '../lib/issues.js'

function MyTasksPage() {
  const { user } = useAuth()
  const [filters, setFilters] = useState({ status: '', priority: '', category: '', dueDate: '' })
  const [issues, setIssues] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const limit = 20
  const isReporter = user.role === 'Reporter'

  useEffect(() => {
    let isCurrent = true
    const params = new URLSearchParams({ page: String(page), limit: String(limit) })
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })
    if (!isReporter) params.set('assignedTechnician', user.id)

    apiRequest(`/issues?${params}`)
      .then((response) => {
        if (isCurrent) {
          setIssues(response.issues)
          setTotal(response.total)
          setTotalPages(Math.max(response.totalPages, 1))
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message)
          setIssues([])
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [filters, isReporter, page, user.id])

  function updateFilter(event) {
    setPage(1)
    setIsLoading(true)
    setError('')
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function changePage(nextPage) {
    setIsLoading(true)
    setError('')
    setPage(nextPage)
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/">
          ← Back to dashboard
        </Link>
        <div className="mt-5">
          <p className="text-sm font-medium text-indigo-600">Your work</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My Tasks</h1>
          <p className="mt-2 text-sm text-slate-500">
            {isReporter
              ? 'Issues you reported. Open an issue to view or manage it if your role permits.'
              : 'Issues assigned to you. Open an issue to view it or update its status.'}
          </p>
        </div>

        {error && (
          <p aria-live="polite" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            Could not load your tasks: {error}
          </p>
        )}

        <section aria-label="Task filters" className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <Filter label="Status" name="status" onChange={updateFilter} options={issueStatuses} value={filters.status} />
          <Filter label="Priority" name="priority" onChange={updateFilter} options={issuePriorities} value={filters.priority} />
          <Filter label="Category" name="category" onChange={updateFilter} options={issueCategories} value={filters.category} />
          <Filter
            label="Due date"
            name="dueDate"
            onChange={updateFilter}
            options={[
              { label: 'Overdue', value: 'overdue' },
              { label: 'Due today', value: 'today' },
              { label: 'Upcoming', value: 'upcoming' },
              { label: 'No due date', value: 'none' },
            ]}
            value={filters.dueDate}
          />
        </section>

        <section aria-label="My tasks" className="mt-5">
          <IssueTable issues={issues} isLoading={isLoading} />
          {!isLoading && !error && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
              <span>{total} task{total === 1 ? '' : 's'} · Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

function Filter({ label, name, onChange, options, value }) {
  return (
    <label>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <select
        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
        name={name}
        onChange={onChange}
        value={value}
      >
        <option value="">All</option>
        {options.map((option) => {
          const value = typeof option === 'string' ? option : option.value
          const label = typeof option === 'string' ? option : option.label
          return <option key={value} value={value}>{label}</option>
        })}
      </select>
    </label>
  )
}

export default MyTasksPage
