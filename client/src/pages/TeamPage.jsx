import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { apiRequest } from '../lib/api.js'

function TeamPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedMemberId = searchParams.get('member')
  const [team, setTeam] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true
    apiRequest('/team')
      .then(({ team: members }) => {
        if (isCurrent) setTeam(members)
      })
      .catch((requestError) => {
        if (isCurrent) setError(requestError.message)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const selectedMember = team.find((member) => member.id === selectedMemberId)

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-7xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/">
          ← Back to dashboard
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-600">People and workload</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Team</h1>
            <p className="mt-2 text-sm text-slate-500">
              Workload totals include only issues visible to your {user.role.toLowerCase()} account.
            </p>
          </div>
          {user.role === 'Admin' && (
            <Link
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              to="/admin/users"
            >
              Manage accounts
            </Link>
          )}
        </div>

        {error && (
          <p aria-live="polite" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            Could not load the team: {error}
          </p>
        )}

        {selectedMemberId && !isLoading && !error && (
          <section
            aria-labelledby="team-member-title"
            className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50/60 p-5"
          >
            {selectedMember ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                      Team member
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900" id="team-member-title">
                      {selectedMember.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">{selectedMember.role}</p>
                  </div>
                  <button
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    onClick={() => setSearchParams({})}
                    type="button"
                  >
                    Back to team
                  </button>
                </div>
                <dl className="mt-4 grid gap-4 border-t border-indigo-100 pt-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Visible assigned issues</dt>
                    <dd className="mt-1 text-lg font-semibold text-slate-900">{selectedMember.assignedIssues}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Completed issues</dt>
                    <dd className="mt-1 text-lg font-semibold text-slate-900">{selectedMember.completedIssues}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-sm text-slate-700" role="status">
                This team member is not available in your directory.
              </p>
            )}
          </section>
        )}

        <section aria-label="Team members" className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {isLoading ? (
            <p aria-live="polite" className="px-5 py-12 text-center text-sm text-slate-500">Loading team…</p>
          ) : error ? null : team.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">No team members found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="px-5 py-3 text-xs font-semibold text-slate-500" scope="col">Name</th>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500" scope="col">Role</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500" scope="col">Visible assigned issues</th>
                    <th className="px-5 py-3 text-right text-xs font-semibold text-slate-500" scope="col">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {team.map((member) => (
                    <tr key={member.id}>
                      <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                        <Link className="hover:text-indigo-700" to={`/team?member=${encodeURIComponent(member.id)}`}>
                          {member.name}
                        </Link>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">{member.role}</td>
                      <td className="px-4 py-4 text-right text-sm text-slate-700">{member.assignedIssues}</td>
                      <td className="px-5 py-4 text-right text-sm text-slate-700">{member.completedIssues}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

export default TeamPage
