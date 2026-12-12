import { ChartCard, ChartState } from './StatusDonutChart.jsx'

function BarChart({ color = '#6366f1', data, isLoading, title }) {
  const maximum = Math.max(...data.map((item) => item.count), 0)

  return (
    <ChartCard title={title}>
      {isLoading ? (
        <ChartState text="Loading chart…" />
      ) : maximum === 0 ? (
        <ChartState text="No issues in this date range." />
      ) : (
        <div aria-label={title} className="space-y-4" role="img">
          {data.map((item) => (
            <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,2fr)_32px] items-center gap-3" key={item.key}>
              <span className="truncate text-xs font-medium text-slate-600" title={item.key}>{item.key}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full" style={{ backgroundColor: color, width: `${(item.count / maximum) * 100}%` }} />
              </span>
              <span className="text-right text-xs font-semibold text-slate-800">{item.count}</span>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  )
}

export default BarChart
