import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import IssueTable from '../components/IssueTable.jsx'
import { apiRequest } from '../lib/api.js'
import { issueCategories, issuePriorities, issueStatuses } from '../lib/issues.js'
import { useAuth } from '../context/useAuth.js'

function IssuesPage() {
  const { user } = useAuth()
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    category: '',
    dueDate: '',
    assignedTechnician: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })
  const [technicians, setTechnicians] = useState([])
  const [issues, setIssues] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user?.role !== 'Admin') {
      return
    }

    let isCurrent = true
    apiRequest('/users')
      .then(({ users }) => {
        if (isCurrent) {
          setTechnicians(users.filter((account) => account.role === 'Technician'))
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [user?.role])

  useEffect(() => {
    let isCurrent = true
    const timeout = window.setTimeout(() => {
      setIsLoading(true)
      setError('')
      const params = new URLSearchParams({ page: String(page), limit: '20' })
      Object.entries(filters).forEach(([key, value]) => {
        if (value) {
          params.set(key, value)
        }
      })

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
          if (isCurrent) {
            setIsLoading(false)
          }
        })
    }, filters.search ? 250 : 0)

    return () => {
      isCurrent = false
      window.clearTimeout(timeout)
    }
  }, [filters, page])

  function updateFilter(event) {
    const { name, value } = event.target
    setPage(1)
    setFilters((current) => ({ ...current, [name]: value }))
  }

  const canCreate = user?.role === 'Admin' || user?.role === 'Reporter'

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/">
          ← Back to dashboard
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-600">Maintenance workspace</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Issues</h1>
            <p className="mt-2 text-sm text-slate-500">Search and manage the issues available to your role.</p>
          </div>
          {canCreate && (
            <Link
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              to="/issues/new"
            >
              Create issue
            </Link>
          )}
        </div>

        {error && (
          <p aria-live="polite" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}

        <section aria-label="Issue filters" className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-slate-600">Search</span>
            <input
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="search"
              onChange={updateFilter}
              placeholder="Search title or description"
              type="search"
              value={filters.search}
            />
          </label>
          <FilterSelect label="Status" name="status" onChange={updateFilter} options={issueStatuses} value={filters.status} />
          <FilterSelect label="Priority" name="priority" onChange={updateFilter} options={issuePriorities} value={filters.priority} />
          <FilterSelect label="Category" name="category" onChange={updateFilter} options={issueCategories} value={filters.category} />
          <FilterSelect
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
          {user?.role === 'Admin' && (
            <label>
              <span className="mb-1 block text-xs font-medium text-slate-600">Assigned technician</span>
              <select
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                name="assignedTechnician"
                onChange={updateFilter}
                value={filters.assignedTechnician}
              >
                <option value="">All technicians</option>
                {technicians.map((technician) => (
                  <option key={technician.id} value={technician.id}>{technician.name}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-600">Sort by</span>
            <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" name="sortBy" onChange={updateFilter} value={filters.sortBy}>
              <option value="createdAt">Creation date</option>
              <option value="priority">Priority</option>
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-600">Order</span>
            <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" name="sortOrder" onChange={updateFilter} value={filters.sortOrder}>
              <option value="desc">Newest / highest first</option>
              <option value="asc">Oldest / lowest first</option>
            </select>
          </label>
        </section>

        <section aria-label="Issues list" className="mt-5">
          <IssueTable issues={issues} isLoading={isLoading} />
          {!isLoading && !error && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
              <span>{total} issue{total === 1 ? '' : 's'} · Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium disabled:opacity-50"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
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

function FilterSelect({ label, name, onChange, options, value }) {
  return (
    <label>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" name={name} onChange={onChange} value={value}>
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

export default IssuesPage
