import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'

function SessionLoading() {
  return (
    <main
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-slate-50 px-6"
    >
      <p className="text-sm font-medium text-slate-600">Checking your session…</p>
    </main>
  )
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, isLoading, sessionError, retrySession } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <SessionLoading />
  }

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <section
          aria-labelledby="session-error-title"
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        >
          <h1 className="text-lg font-semibold text-slate-900" id="session-error-title">
            We couldn&apos;t verify your session
          </h1>
          <p className="mt-2 text-sm text-slate-600" role="alert">
            {sessionError}
          </p>
          <button
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onClick={retrySession}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  if (!user) {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate replace to="/" />
  }

  return children
}

export default ProtectedRoute
