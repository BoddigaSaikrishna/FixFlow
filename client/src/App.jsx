import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardHeader from './components/DashboardHeader.jsx'
import IssueTable from './components/IssueTable.jsx'
import Sidebar from './components/Sidebar.jsx'
import StatCard from './components/StatCard.jsx'
import { useAuth } from './context/useAuth.js'
import { metrics } from './data/dashboardData.js'
import { analyticsQuery, defaultAnalyticsFilters } from './lib/analytics.js'
import { apiRequest } from './lib/api.js'
import './App.css'

const displayDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}).format(new Date())

function App() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there'
  const [activeSection, setActiveSection] = useState('Overview')
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [summary, setSummary] = useState(null)
  const [analyticsSummary, setAnalyticsSummary] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let isCurrent = true
    const query = analyticsQuery(defaultAnalyticsFilters())
    Promise.all([
      apiRequest('/issues/summary'),
      apiRequest(`/analytics/summary?${query}`),
    ])
      .then(([issueSummary, analytics]) => {
        if (isCurrent) {
          setSummary(issueSummary)
          setAnalyticsSummary(analytics)
        }
      })
      .catch((error) => {
        if (isCurrent) setLoadError(error.message)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [])

  const filteredIssues = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    if (!query) {
      return summary?.recentIssues || []
    }

    return (summary?.recentIssues || []).filter((issue) =>
      [issue.id, issue._id, issue.title, issue.description, issue.category, issueUserName(issue.assignedTechnician)]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [searchQuery, summary])

  const dashboardMetrics = metrics.map((metric, index) => {
    const countKeys = ['total', 'open', 'inProgress', 'resolved']
    return {
      ...metric,
      value: isLoading ? '…' : String(analyticsSummary?.counts[countKeys[index]] ?? 0),
      change: null,
      period: '',
    }
  })

  const handleNavigation = (section) => {
    setActiveSection(section)
    setIsMobileNavOpen(false)
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {isMobileNavOpen && (
        <button
          aria-label="Close navigation menu"
          className="fixed inset-0 z-30 cursor-default bg-slate-950/40 lg:hidden"
          onClick={() => setIsMobileNavOpen(false)}
          type="button"
        />
      )}

      <Sidebar
        activeSection={activeSection}
        isOpen={isMobileNavOpen}
        onLogout={handleLogout}
        onNavigate={handleNavigation}
        user={user}
      />

      <div className="min-h-screen lg:pl-[260px]">
        <DashboardHeader
          onMenuClick={() => setIsMobileNavOpen(true)}
          onSearchChange={setSearchQuery}
          searchQuery={searchQuery}
          user={user}
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 pb-10 pt-7 sm:px-6 lg:px-9 lg:pt-9">
          <section aria-labelledby="dashboard-title">
            <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 text-sm font-medium text-indigo-600">
                  {displayDate}
                </p>
                <h1
                  className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
                  id="dashboard-title"
                >
                  Welcome back, {firstName}
                </h1>
                <p className="mt-2 text-sm text-slate-500 sm:text-base">
                  Here&apos;s what&apos;s happening across your facilities today.
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <span className="size-2 rounded-full bg-emerald-500" />
                All systems operational
              </div>
            </div>

            <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {dashboardMetrics.map((metric) => (
                <StatCard key={metric.label} metric={metric} />
              ))}
            </div>
          </section>

          {loadError && (
            <p aria-live="polite" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
              Could not load issue data: {loadError}
            </p>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
            <section aria-labelledby="recent-issues-title" className="min-w-0">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2
                    className="text-lg font-semibold tracking-tight text-slate-900"
                    id="recent-issues-title"
                  >
                    Recent issues
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Keep an eye on the latest maintenance requests.
                  </p>
                </div>
                <Link className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50" to="/issues">
                  View all issues
                </Link>
              </div>
              <IssueTable issues={filteredIssues} isLoading={isLoading} searchQuery={searchQuery} />
            </section>

            <section aria-labelledby="workflow-summary-title" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-slate-900" id="workflow-summary-title">Issue workflow</h2>
                  <p className="mt-1 text-sm text-slate-500">A live view of issues you can access.</p>
                </div>
                <span className="size-2 rounded-full bg-emerald-500" />
              </div>
              <dl className="mt-5 space-y-4">
                {[
                  ['Open', summary?.counts.open],
                  ['In Progress', summary?.counts.inProgress],
                  ['Resolved', summary?.counts.resolved],
                  ['Closed', summary?.counts.closed],
                ].map(([label, count]) => (
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0" key={label}>
                    <dt className="text-sm text-slate-600">{label}</dt>
                    <dd className="text-sm font-semibold text-slate-900">{isLoading ? '…' : count ?? 0}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <footer className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-400">
            FixFlow dashboard · Issue access follows your account role
          </footer>
        </main>
      </div>
    </div>
  )
}

function issueUserName(user) {
  return user?.name || ''
}

export default App
