const colors = ['#6366f1', '#3b82f6', '#10b981', '#94a3b8']
const radius = 48
const circumference = 2 * Math.PI * radius

function StatusDonutChart({ data, isLoading }) {
  const total = data.reduce((sum, item) => sum + item.count, 0)
  const segments = data.map((item, index) => {
    const length = total ? (item.count / total) * circumference : 0
    const offset = data
      .slice(0, index)
      .reduce((sum, previous) => sum + (total ? (previous.count / total) * circumference : 0), 0)
    return { item, index, length, offset }
  })

  return (
    <ChartCard title="Issues by status">
      {isLoading ? (
        <ChartState text="Loading chart…" />
      ) : total === 0 ? (
        <ChartState text="No issues in this date range." />
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
          <svg aria-label={`Issue status distribution, ${total} total issues`} className="size-44 shrink-0" role="img" viewBox="0 0 120 120">
            <circle cx="60" cy="60" fill="none" r={radius} stroke="#e2e8f0" strokeWidth="16" />
            {segments.map(({ item, index, length, offset }) => (
                <circle
                  cx="60"
                  cy="60"
                  fill="none"
                  key={item.key}
                  r={radius}
                  stroke={colors[index % colors.length]}
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-offset}
                  strokeWidth="16"
                  transform="rotate(-90 60 60)"
                />
            ))}
            <text dominantBaseline="middle" fill="#0f172a" fontSize="19" fontWeight="700" textAnchor="middle" x="60" y="55">
              {total}
            </text>
            <text dominantBaseline="middle" fill="#64748b" fontSize="7" textAnchor="middle" x="60" y="70">
              ISSUES
            </text>
          </svg>
          <ul className="w-full space-y-3 sm:max-w-52">
            {data.map((item, index) => (
              <li className="flex items-center justify-between gap-4 text-sm" key={item.key}>
                <span className="flex items-center gap-2 text-slate-600">
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
                  {item.key}
                </span>
                <span className="font-semibold text-slate-900">{item.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  )
}

export function ChartCard({ children, title }) {
  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-label={title}>
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function ChartState({ text }) {
  return <p className="py-10 text-center text-sm text-slate-500">{text}</p>
}

export default StatusDonutChart
