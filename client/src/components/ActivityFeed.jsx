import Icon from './Icon.jsx'

function ActivityFeed({ activities }) {
  return (
    <section aria-labelledby="activity-title">
      <div className="mb-4">
        <h2
          className="text-lg font-semibold tracking-tight text-slate-900"
          id="activity-title"
        >
          Recent activity
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          The latest updates from your team.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/40 sm:p-6">
        <ol className="space-y-0">
          {activities.map((activity, index) => (
            <li className="relative flex gap-3.5 pb-6 last:pb-0" key={activity.id}>
              {index < activities.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-[17px] top-9 w-px bg-slate-100"
                />
              )}
              <span
                className={`relative z-10 flex size-[35px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-white ${activity.avatarColor}`}
              >
                {activity.initials}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[13px] leading-5 text-slate-600">
                  <span className="font-semibold text-slate-800">
                    {activity.person}
                  </span>{' '}
                  {activity.action}
                </p>
                <p className="mt-1 truncate text-xs font-medium text-indigo-600">
                  {activity.issue}
                </p>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                  <Icon className="size-3" name="clock" />
                  {activity.time}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-center gap-2 rounded-lg bg-indigo-50/70 px-3 py-2.5 text-xs text-indigo-700">
          <Icon className="size-4 shrink-0" name="activity" />
          <span>Team activity is up 18% this week</span>
        </div>
      </div>
    </section>
  )
}

export default ActivityFeed
