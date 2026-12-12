import { ChartCard, ChartState } from './StatusDonutChart.jsx'

const chartWidth = 640
const chartHeight = 210
const padding = { top: 16, right: 12, bottom: 34, left: 30 }

function TrendChart({ created, isLoading, resolved }) {
  const allValues = [...created, ...resolved]
  const hasData = allValues.some((point) => point.count > 0)
  const maxValue = Math.max(...allValues.map((point) => point.count), 1)
  const width = chartWidth - padding.left - padding.right
  const height = chartHeight - padding.top - padding.bottom
  const dateLabels = [...new Set(allValues.map((point) => point._id))].sort()

  function pointCoordinates(data) {
    const lookup = new Map(data.map((point) => [point._id, point.count]))
    return dateLabels.map((date, index) => {
      const x = padding.left + (dateLabels.length <= 1 ? width / 2 : (index / (dateLabels.length - 1)) * width)
      const y = padding.top + height - ((lookup.get(date) || 0) / maxValue) * height
      return `${x},${y}`
    }).join(' ')
  }

  return (
    <ChartCard title="Issue creation and resolution trends">
      {isLoading ? (
        <ChartState text="Loading trends…" />
      ) : !hasData ? (
        <ChartState text="No issue activity in this date range." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full bg-indigo-500" />Created</span>
            <span className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full bg-emerald-500" />Resolved</span>
          </div>
          <svg aria-label="Daily issue creation and resolution trend" className="w-full overflow-visible" preserveAspectRatio="none" role="img" viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
            {[0, 0.5, 1].map((fraction) => {
              const y = padding.top + height * fraction
              return <line key={fraction} stroke="#e2e8f0" x1={padding.left} x2={chartWidth - padding.right} y1={y} y2={y} />
            })}
            <polyline fill="none" points={pointCoordinates(created)} stroke="#6366f1" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" vectorEffect="non-scaling-stroke" />
            <polyline fill="none" points={pointCoordinates(resolved)} stroke="#10b981" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" vectorEffect="non-scaling-stroke" />
            {dateLabels.length === 1 && (
              <>
                <circle cx={padding.left + width / 2} cy={padding.top + height - ((created[0]?.count || 0) / maxValue) * height} fill="#6366f1" r="4" />
                <circle cx={padding.left + width / 2} cy={padding.top + height - ((resolved[0]?.count || 0) / maxValue) * height} fill="#10b981" r="4" />
              </>
            )}
            {dateLabels.map((date, index) => {
              const x = padding.left + (dateLabels.length <= 1 ? width / 2 : (index / (dateLabels.length - 1)) * width)
              return (
                <text fill="#64748b" fontSize="10" key={date} textAnchor="middle" x={x} y={chartHeight - 8}>
                  {date.slice(5)}
                </text>
              )
            })}
          </svg>
        </>
      )}
    </ChartCard>
  )
}

export default TrendChart
