import Icon from './Icon.jsx'

function StatCard({ metric }) {
  const isPositive = metric.trendTone === 'positive'

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40 transition hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-200/60">
      <div className="flex items-start justify-between gap-3">
        <span className={`flex size-10 items-center justify-center rounded-lg ${metric.iconBackground} ${metric.iconColor}`}>
          <Icon className="size-[19px]" name={metric.icon} />
        </span>
        {metric.change && <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
            isPositive
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <Icon
            className="size-3"
            name={
              metric.trendDirection === 'down' ? 'arrowDownRight' : 'arrowUpRight'
            }
          />
          {metric.change}
        </span>}
      </div>
      <p className="mt-4 text-sm font-medium text-slate-500">{metric.label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <p className="text-[30px] font-bold leading-tight tracking-tight text-slate-900">
          {metric.value}
        </p>
        {metric.period && <span className="text-xs text-slate-400">{metric.period}</span>}
      </div>
    </article>
  )
}

export default StatCard
