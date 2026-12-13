import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import Icon from './Icon.jsx'

const notificationMessages = {
  assignment: 'An issue was assigned to you',
  status_change: 'An issue status changed',
  comment: 'A new comment was added',
}

function formatNotificationDate(value) {
  if (!value) return ''

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function NotificationBell() {
  const navigate = useNavigate()
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  const [openingId, setOpeningId] = useState('')
  const [error, setError] = useState('')

  const loadNotifications = useCallback(async () => {
    try {
      const result = await apiRequest('/notifications?limit=10')
      setNotifications(result.notifications)
      setUnreadCount(result.unreadCount)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialRequestId = window.setTimeout(loadNotifications, 0)
    const intervalId = window.setInterval(loadNotifications, 60_000)
    return () => {
      window.clearTimeout(initialRequestId)
      window.clearInterval(intervalId)
    }
  }, [loadNotifications])

  useEffect(() => {
    if (!isOpen) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  async function handleToggle() {
    const shouldOpen = !isOpen
    setIsOpen(shouldOpen)
    if (shouldOpen) await loadNotifications()
  }

  async function handleOpenNotification(notification) {
    setError('')
    setOpeningId(notification.id)
    try {
      if (!notification.readAt) {
        await apiRequest(`/notifications/${notification.id}/read`, { method: 'PATCH' })
      }
      setIsOpen(false)
      navigate(`/issues/${notification.issueId}`)
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setOpeningId('')
    }
  }

  async function handleMarkAllRead() {
    setError('')
    setIsMarkingAll(true)
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' })
      await loadNotifications()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsMarkingAll(false)
    }
  }

  const unreadLabel = unreadCount === null
    ? 'Notifications'
    : `Notifications, ${unreadCount} unread`

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-controls="notifications-menu"
        aria-expanded={isOpen}
        aria-label={unreadLabel}
        className="relative flex size-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        onClick={handleToggle}
        ref={buttonRef}
        type="button"
      >
        <Icon name="bell" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10"
          id="notifications-menu"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
              <p className="mt-0.5 text-xs text-slate-500" aria-live="polite">
                {unreadCount === null ? 'Unread count unavailable' : `${unreadCount} unread`}
              </p>
            </div>
            <button
              className="rounded px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!unreadCount || isMarkingAll || isLoading}
              onClick={handleMarkAllRead}
              type="button"
            >
              {isMarkingAll ? 'Saving…' : 'Mark all read'}
            </button>
          </div>

          {error && (
            <div className="border-b border-rose-100 bg-rose-50 px-4 py-3">
              <p className="text-xs text-rose-700" role="alert">{error}</p>
              <button
                className="mt-2 text-xs font-semibold text-rose-800 underline"
                onClick={loadNotifications}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          {isLoading ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500" role="status">
              Loading notifications…
            </p>
          ) : !error && notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              You&apos;re all caught up.
            </p>
          ) : (
            <ul className="max-h-[min(26rem,65vh)] overflow-y-auto divide-y divide-slate-100">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
                    disabled={openingId === notification.id}
                    onClick={() => handleOpenNotification(notification)}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        notification.readAt ? 'bg-slate-200' : 'bg-indigo-500'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-slate-800">
                        {notificationMessages[notification.type] || 'Issue update'}
                      </span>
                      <span className="mt-1 block truncate text-sm text-slate-700">
                        {notification.issueTitle}
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-400">
                        {formatNotificationDate(notification.createdAt)}
                      </span>
                    </span>
                    {openingId === notification.id && (
                      <span className="text-xs text-slate-400">Opening…</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

export default NotificationBell
