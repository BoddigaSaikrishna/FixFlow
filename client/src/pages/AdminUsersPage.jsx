import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { apiRequest } from '../lib/api.js'

const roles = ['Admin', 'Reporter', 'Technician']

function AdminUsersPage() {
  const { user: currentUser, updateUser } = useAuth()
  const [users, setUsers] = useState([])
  const [roleDrafts, setRoleDrafts] = useState({})
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Technician',
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [savingUserId, setSavingUserId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let isCurrent = true

    apiRequest('/users')
      .then((response) => {
        if (isCurrent) {
          setUsers(response.users)
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [])

  async function createUser(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsCreating(true)

    try {
      const response = await apiRequest('/users', {
        method: 'POST',
        body: form,
      })
      setUsers((current) => [response.user, ...current])
      setForm({ name: '', email: '', password: '', role: 'Technician' })
      setNotice(`Created ${response.user.name} as ${response.user.role}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsCreating(false)
    }
  }

  async function saveRole(user) {
    const role = roleDrafts[user.id] || user.role
    if (role === user.role) {
      return
    }

    setError('')
    setNotice('')
    setSavingUserId(user.id)

    try {
      const response = await apiRequest(`/users/${user.id}/role`, {
        method: 'PATCH',
        body: { role },
      })
      setUsers((current) =>
        current.map((item) => (item.id === user.id ? response.user : item)),
      )
      if (String(currentUser.id) === String(response.user.id)) {
        updateUser(response.user)
      }
      setNotice(`Updated ${response.user.name} to ${response.user.role}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingUserId('')
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-6xl">
        <Link
          className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          to="/"
        >
          ← Back to dashboard
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-600">Administration</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              User management
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Create accounts and assign the access each teammate needs.
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            Admin access
          </span>
        </div>

        {error && (
          <p
            aria-live="polite"
            className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            role="alert"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            aria-live="polite"
            className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            role="status"
          >
            {notice}
          </p>
        )}

        <section
          aria-labelledby="create-user-title"
          className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <h2 className="text-base font-semibold text-slate-900" id="create-user-title">
            Add a teammate
          </h2>
          <form
            className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
            onSubmit={createUser}
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="user-name">
                Name
              </label>
              <input
                autoComplete="name"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                id="user-name"
                maxLength="100"
                minLength="2"
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                required
                value={form.name}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="user-email">
                Email
              </label>
              <input
                autoComplete="email"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                id="user-email"
                maxLength="254"
                onChange={(event) =>
                  setForm((current) => ({ ...current, email: event.target.value }))
                }
                required
                type="email"
                value={form.email}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="user-password">
                Temporary password
              </label>
              <input
                autoComplete="new-password"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                id="user-password"
                maxLength="72"
                minLength="8"
                onChange={(event) =>
                  setForm((current) => ({ ...current, password: event.target.value }))
                }
                required
                type="password"
                value={form.password}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="user-role">
                Role
              </label>
              <select
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                id="user-role"
                onChange={(event) =>
                  setForm((current) => ({ ...current, role: event.target.value }))
                }
                value={form.role}
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                className="h-10 w-full rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isCreating}
                type="submit"
              >
                {isCreating ? 'Adding…' : 'Add user'}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="users-list-title" className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900" id="users-list-title">
              Team accounts
            </h2>
            <span className="text-xs text-slate-500">{users.length} users</span>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {isLoading ? (
              <p aria-live="polite" className="px-5 py-10 text-center text-sm text-slate-500">
                Loading users…
              </p>
            ) : users.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No users found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50">
                      <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400" scope="col">
                        User
                      </th>
                      <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400" scope="col">
                        Role
                      </th>
                      <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400" scope="col">
                        Joined
                      </th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400" scope="col">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((user) => {
                      const selectedRole = roleDrafts[user.id] || user.role

                      return (
                        <tr key={user.id}>
                          <td className="px-5 py-4">
                            <p className="text-sm font-semibold text-slate-800">{user.name}</p>
                            <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                          </td>
                          <td className="px-4 py-4">
                            <label className="sr-only" htmlFor={`role-${user.id}`}>
                              Role for {user.name}
                            </label>
                            <select
                              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                              id={`role-${user.id}`}
                              onChange={(event) =>
                                setRoleDrafts((current) => ({
                                  ...current,
                                  [user.id]: event.target.value,
                                }))
                              }
                              value={selectedRole}
                            >
                              {roles.map((role) => (
                                <option key={role} value={role}>
                                  {role}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-4 text-xs text-slate-500">
                            {user.createdAt
                              ? new Date(user.createdAt).toLocaleDateString()
                              : '—'}
                          </td>
                          <td className="px-4 py-4 text-right">
                            <button
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={savingUserId === user.id || selectedRole === user.role}
                              onClick={() => saveRole(user)}
                              type="button"
                            >
                              {savingUserId === user.id ? 'Saving…' : 'Save role'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminUsersPage
