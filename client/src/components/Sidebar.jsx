import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'

const navigation = [
  { label: 'Overview', icon: 'grid', to: '/' },
  { label: 'Issues', icon: 'activity', to: '/issues' },
  { label: 'My Tasks', icon: 'checkCircle' },
  { label: 'Team', icon: 'users' },
  { label: 'Reports', icon: 'layers', to: '/analytics' },
  { label: 'Settings', icon: 'settings' },
]

function Sidebar({ activeSection, isOpen, onLogout, onNavigate, user }) {
  const [logoutError, setLogoutError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleLogout() {
    setLogoutError('')
    setIsLoggingOut(true)

    try {
      await onLogout()
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setIsLoggingOut(false)
    }
  }

  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  return (
    <aside
      aria-label="Main sidebar"
      className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-out lg:translate-x-0 ${
        isOpen
          ? 'visible translate-x-0'
          : 'invisible -translate-x-full lg:visible lg:translate-x-0'
      }`}
    >
      <Link
        className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-6"
        to="/"
        onClick={() => onNavigate('Overview')}
      >
        <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
          <Icon className="size-[21px]" name="wrench" />
        </span>
        <span>
          <span className="block text-lg font-bold tracking-tight text-slate-900">
            FixFlow
          </span>
          <span className="block text-[11px] font-medium tracking-wide text-slate-400">
            MAINTENANCE HUB
          </span>
        </span>
      </Link>

      <div className="px-4 pb-3 pt-7">
        <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
          Workspace
        </p>
        <nav aria-label="Primary navigation" className="mt-3 space-y-1">
          {navigation.map((item) => {
            const isActive = activeSection === item.label

            return item.to ? (
              <Link
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                key={item.label}
                onClick={() => onNavigate(item.label)}
                to={item.to}
              >
                <Icon
                  className={`size-[18px] ${
                    isActive
                      ? 'text-indigo-600'
                      : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                  name={item.icon}
                />
                <span className="flex-1">{item.label}</span>
              </Link>
            ) : (
              <button
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                key={item.label}
                onClick={() => onNavigate(item.label)}
                type="button"
              >
                <Icon
                  className={`size-[18px] ${
                    isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                  name={item.icon}
                />
                <span className="flex-1">{item.label}</span>
              </button>
            )
          })}
          {user?.role === 'Admin' && (
            <Link
              className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              onClick={() => {
                setLogoutError('')
                onNavigate('Overview')
              }}
              to="/admin/users"
            >
              <Icon
                className="size-[18px] text-slate-400 group-hover:text-slate-600"
                name="users"
              />
              <span className="flex-1">Manage users</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="mt-auto border-t border-slate-100 p-4">
        <div className="rounded-xl bg-slate-50 p-3.5">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
              <Icon className="size-[18px]" name="shield" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">
                Northstar Facilities
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Pro workspace</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 px-2 py-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
            {initials || 'U'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-slate-800">
              {user?.name || 'FixFlow user'}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-slate-500">
              {user?.role || ''}
            </span>
          </span>
        </div>
        <button
          className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoggingOut}
          onClick={handleLogout}
          type="button"
        >
          <Icon className="size-4" name="logOut" />
          {isLoggingOut ? 'Signing out…' : 'Sign out'}
        </button>
        {logoutError && (
          <p className="mt-2 px-2 text-xs text-rose-700" role="alert">
            {logoutError}
          </p>
        )}
      </div>
    </aside>
  )
}

export default Sidebar
