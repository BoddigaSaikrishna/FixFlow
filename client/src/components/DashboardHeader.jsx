import Icon from './Icon.jsx'

function DashboardHeader({ onMenuClick, onSearchChange, searchQuery, user }) {
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-9">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          aria-label="Open navigation menu"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:hidden"
          onClick={onMenuClick}
          type="button"
        >
          <Icon name="menu" />
        </button>
        <label className="relative hidden w-full max-w-md md:block">
          <span className="sr-only">Search issues</span>
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400"
            name="search"
          />
          <input
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search issues, people..."
            type="search"
            value={searchQuery}
          />
        </label>
        <p className="truncate text-sm font-semibold text-slate-800 md:hidden">
          Overview
        </p>
      </div>

      <div className="ml-3 flex shrink-0 items-center gap-2 sm:gap-3">
        <span className="hidden h-8 items-center gap-2 rounded-full bg-emerald-50 px-3 text-xs font-medium text-emerald-700 sm:flex">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Live workspace
        </span>
        <button
          aria-label="Notifications, 3 unread"
          className="relative flex size-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          type="button"
        >
          <Icon name="bell" />
          <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-white bg-rose-500" />
        </button>
        <span className="hidden h-8 w-px bg-slate-200 sm:block" />
        <span className="flex size-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 ring-2 ring-white">
          {initials || 'U'}
        </span>
        <span className="hidden text-sm font-medium text-slate-700 lg:block">
          {user?.name || 'FixFlow user'}
        </span>
      </div>
    </header>
  )
}

export default DashboardHeader
