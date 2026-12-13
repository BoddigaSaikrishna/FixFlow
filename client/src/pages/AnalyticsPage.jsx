import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AnalyticsFilters from '../components/AnalyticsFilters.jsx'
import CategoryChart from '../components/CategoryChart.jsx'
import PriorityBarChart from '../components/PriorityBarChart.jsx'
import StatCard from '../components/StatCard.jsx'
import StatusDonutChart from '../components/StatusDonutChart.jsx'
import TrendChart from '../components/TrendChart.jsx'
import WorkloadChart from '../components/WorkloadChart.jsx'
import { useAuth } from '../context/useAuth.js'
import { analyticsQuery, defaultAnalyticsFilters } from '../lib/analytics.js'
import { apiRequest, downloadFile } from '../lib/api.js'

const initialData = {
  summary: null,
  distributions: { statuses: [], priorities: [], categories: [] },
  trends: { created: [], resolved: [] },
  workload: [],
}

function AnalyticsPage() {
  const { user } = useAuth()
  const [filters, setFilters] = useState(defaultAnalyticsFilters)
  const [data, setData] = useState(initialData)
  const [technicians, setTechnicians] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)
  const [error, setError] = useState('')
  const [downloadError, setDownloadError] = useState('')
  const query = useMemo(() => analyticsQuery(filters), [filters])

  useEffect(() => {
    let isCurrent = true
    const suffix = `?${query}`
    Promise.all([
      apiRequest(`/analytics/summary${suffix}`),
      apiRequest(`/analytics/distributions${suffix}`),
      apiRequest(`/analytics/trends${suffix}`),
      apiRequest(`/analytics/workload${suffix}`),
    ])
      .then(([summary, distributions, trends, workload]) => {
        if (isCurrent) {
          setData({ summary, distributions, trends, workload: workload.workload })
          setTechnicians((current) => {
            const available = new Map(current.map((technician) => [technician.technicianId, technician]))
            workload.workload.forEach((technician) => {
              if (technician.technicianId) available.set(technician.technicianId, technician)
            })
            return [...available.values()]
          })
          setError('')
        }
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
  }, [query])

  function updateFilter(event) {
    const { name, value } = event.target
    setError('')
    setIsLoading(true)
    setFilters((current) => ({ ...current, [name]: value }))
  }

  async function exportCsv() {
    setDownloadError('')
    setIsDownloading(true)
    try {
      await downloadFile(`/reports/issues.csv?${query}`, 'fixflow-issues.csv')
    } catch (requestError) {
      setDownloadError(requestError.message)
    } finally {
      setIsDownloading(false)
    }
  }

  const counts = data.summary?.counts
  const stats = [
    { label: 'Total issues', value: counts?.total, icon: 'layers', iconBackground: 'bg-indigo-50', iconColor: 'text-indigo-600' },
    { label: 'Open', value: counts?.open, icon: 'activity', iconBackground: 'bg-amber-50', iconColor: 'text-amber-600' },
    { label: 'In progress', value: counts?.inProgress, icon: 'clock', iconBackground: 'bg-blue-50', iconColor: 'text-blue-600' },
    { label: 'Resolved', value: counts?.resolved, icon: 'checkCircle', iconBackground: 'bg-emerald-50', iconColor: 'text-emerald-600' },
    { label: 'Closed', value: counts?.closed, icon: 'checkCircle', iconBackground: 'bg-slate-100', iconColor: 'text-slate-600' },
    { label: 'High priority', value: counts?.highPriority, icon: 'activity', iconBackground: 'bg-orange-50', iconColor: 'text-orange-600' },
    { label: 'Critical priority', value: counts?.criticalPriority, icon: 'activity', iconBackground: 'bg-rose-50', iconColor: 'text-rose-600' },
    { label: 'Created in period', value: counts?.createdInPeriod, icon: 'clock', iconBackground: 'bg-sky-50', iconColor: 'text-sky-600' },
    ...(user.role === 'Technician'
      ? [{ label: 'Assigned to you', value: counts?.assignedToMe, icon: 'briefcase', iconBackground: 'bg-violet-50', iconColor: 'text-violet-600' }]
      : []),
  ].map((metric) => ({
    ...metric,
    value: isLoading ? '…' : error ? '—' : String(metric.value ?? 0),
  }))

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/">
          ← Back to dashboard
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-indigo-600">Data-driven reports</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Analytics</h1>
            <p className="mt-2 text-sm text-slate-500">
              Showing the issues available to your {user.role.toLowerCase()} account.
            </p>
          </div>
          <button
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isDownloading}
            onClick={exportCsv}
            type="button"
          >
            {isDownloading ? 'Preparing CSV…' : 'Export CSV'}
          </button>
        </div>

        <div className="mt-6">
          <AnalyticsFilters
            filters={filters}
            onChange={updateFilter}
            showTechnicianFilter={user.role === 'Admin'}
            technicians={technicians}
          />
        </div>

        {error && (
          <p aria-live="polite" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            Could not load analytics: {error}
          </p>
        )}
        {downloadError && (
          <p aria-live="polite" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            CSV export failed: {downloadError}
          </p>
        )}

        <section aria-label="Issue statistics" className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((metric) => <StatCard key={metric.label} metric={metric} />)}
        </section>

        <section aria-labelledby="report-summary-title" className="mt-5 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900" id="report-summary-title">Report summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            {isLoading
              ? 'Updating report…'
              : error
                ? 'Report data is unavailable for these filters.'
              : `${counts?.total ?? 0} matching issues, including ${counts?.createdInPeriod ?? 0} created from ${filters.from} through ${filters.to}.`}
          </p>
        </section>

        <section aria-label="Issue charts" className="mt-5 grid gap-5 lg:grid-cols-2">
          {error ? (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500 lg:col-span-2" role="status">
              Charts are hidden until the selected report filters load successfully.
            </p>
          ) : (
            <>
              <StatusDonutChart data={data.distributions.statuses} isLoading={isLoading} />
              <PriorityBarChart data={data.distributions.priorities} isLoading={isLoading} />
              <CategoryChart data={data.distributions.categories} isLoading={isLoading} />
              <WorkloadChart data={data.workload} isLoading={isLoading} />
              <div className="lg:col-span-2">
                <TrendChart created={data.trends.created} isLoading={isLoading} resolved={data.trends.resolved} />
              </div>
            </>
          )}
        </section>
        <p className="mt-5 text-xs text-slate-400">
          Resolution history is shown only for issues with a recorded resolution date.
        </p>
      </div>
    </main>
  )
}

export default AnalyticsPage
