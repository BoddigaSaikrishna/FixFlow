import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.jsx'
import { useAuth } from '../context/useAuth.js'

function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (form.password !== form.confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
      })
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      description="Create an account to report and track maintenance issues."
      eyebrow="Get started"
      title="Create your account"
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="register-name"
          >
            Full name
          </label>
          <input
            autoComplete="name"
            className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="register-name"
            maxLength="100"
            minLength="2"
            name="name"
            onChange={updateField}
            placeholder="Your name"
            required
            value={form.name}
          />
        </div>
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="register-email"
          >
            Email address
          </label>
          <input
            autoComplete="email"
            className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="register-email"
            maxLength="254"
            name="email"
            onChange={updateField}
            placeholder="you@company.com"
            required
            type="email"
            value={form.email}
          />
        </div>
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="register-password"
          >
            Password
          </label>
          <input
            autoComplete="new-password"
            className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="register-password"
            maxLength="72"
            minLength="8"
            name="password"
            onChange={updateField}
            required
            type="password"
            value={form.password}
          />
        </div>
        <div>
          <label
            className="mb-1.5 block text-sm font-medium text-slate-700"
            htmlFor="register-confirm-password"
          >
            Confirm password
          </label>
          <input
            autoComplete="new-password"
            className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="register-confirm-password"
            maxLength="72"
            minLength="8"
            name="confirmPassword"
            onChange={updateField}
            required
            type="password"
            value={form.confirmPassword}
          />
        </div>
        <p className="text-xs leading-5 text-slate-500">
          New accounts start as Reporters. An Admin can assign additional roles.
        </p>

        {error && (
          <p
            aria-live="polite"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          className="flex h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link
          className="font-semibold text-indigo-600 hover:text-indigo-700"
          to="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}

export default RegisterPage
