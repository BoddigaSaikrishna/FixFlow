import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { apiRequest } from '../lib/api.js'

const preferenceFields = [
  { key: 'assignments', label: 'Issue assignment notifications' },
  { key: 'statusChanges', label: 'Issue status change notifications' },
  { key: 'comments', label: 'New comment notifications' },
]

function SettingsPage() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [preferences, setPreferences] = useState({
    assignments: user.notificationPreferences?.assignments ?? true,
    statusChanges: user.notificationPreferences?.statusChanges ?? true,
    comments: user.notificationPreferences?.comments ?? true,
  })
  const [isSavingName, setIsSavingName] = useState(false)
  const [isSavingPreferences, setIsSavingPreferences] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function saveName(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSavingName(true)
    try {
      const { user: updatedUser } = await apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: { name },
      })
      updateUser(updatedUser)
      setName(updatedUser.name)
      setNotice('Your profile name was updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSavingName(false)
    }
  }

  async function savePreferences(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSavingPreferences(true)
    try {
      const { user: updatedUser } = await apiRequest('/users/me/notification-preferences', {
        method: 'PATCH',
        body: preferences,
      })
      updateUser(updatedUser)
      setPreferences(updatedUser.notificationPreferences)
      setNotice('Your notification preferences were saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSavingPreferences(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-3xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/">
          ← Back to dashboard
        </Link>
        <div className="mt-5">
          <p className="text-sm font-medium text-indigo-600">Your account</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Settings</h1>
        </div>

        {error && (
          <p aria-live="polite" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p aria-live="polite" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700" role="status">
            {notice}
          </p>
        )}

        <form className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" onSubmit={saveName}>
          <h2 className="text-base font-semibold text-slate-900">Profile</h2>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-medium text-slate-600">Name</span>
            <input
              autoComplete="name"
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              maxLength={100}
              minLength={2}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-medium text-slate-600">Email (read-only)</span>
            <input className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500" readOnly value={user.email} />
          </label>
          <button
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSavingName || name.trim().length < 2 || name.trim() === user.name}
            type="submit"
          >
            {isSavingName ? 'Saving…' : 'Save name'}
          </button>
        </form>

        <form className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" onSubmit={savePreferences}>
          <h2 className="text-base font-semibold text-slate-900">Notification preferences</h2>
          <p className="mt-1 text-sm text-slate-500">Choose which issue updates may notify you.</p>
          <div className="mt-4 space-y-3">
            {preferenceFields.map(({ key, label }) => (
              <label className="flex items-center gap-3 text-sm text-slate-700" key={key}>
                <input
                  checked={preferences[key]}
                  className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))}
                  type="checkbox"
                />
                {label}
              </label>
            ))}
          </div>
          <button
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSavingPreferences}
            type="submit"
          >
            {isSavingPreferences ? 'Saving…' : 'Save preferences'}
          </button>
        </form>
      </div>
    </main>
  )
}

export default SettingsPage
