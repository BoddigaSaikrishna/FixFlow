import Icon from './Icon.jsx'
import GlobalSearch from './GlobalSearch.jsx'
import NotificationBell from './NotificationBell.jsx'

function DashboardHeader({ isMenuOpen, onMenuClick, user }) {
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
          aria-controls="main-sidebar"
          aria-expanded={isMenuOpen}
          aria-label="Open navigation menu"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:hidden"
          onClick={onMenuClick}
          type="button"
        >
          <Icon name="menu" />
        </button>
        <GlobalSearch />
        <p className="truncate text-sm font-semibold text-slate-800 md:hidden">
          Overview
        </p>
      </div>

      <div className="ml-3 flex shrink-0 items-center gap-2 sm:gap-3">
        <NotificationBell />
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
