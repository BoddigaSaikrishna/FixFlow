import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import IssueForm from '../components/IssueForm.jsx'
import { apiRequest } from '../lib/api.js'
import { useAuth } from '../context/useAuth.js'

function IssueEditorPage() {
  const { issueId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submitIssue(values) {
    setError('')
    setIsSubmitting(true)
    try {
      const response = await apiRequest(
        issueId ? `/issues/${issueId}` : '/issues',
        { method: issueId ? 'PATCH' : 'POST', body: values },
      )
      navigate(`/issues/${response.issue.id || response.issue._id}`, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (issueId) {
    return <ExistingIssueEditor issueId={issueId} user={user} onSubmit={submitIssue} isSubmitting={isSubmitting} error={error} />
  }

  if (user?.role !== 'Admin' && user?.role !== 'Reporter') {
    return <NotAllowed />
  }

  return (
    <EditorShell title="Create an issue" description="Describe the maintenance problem so the right person can respond.">
      {error && <ErrorMessage message={error} />}
      <IssueForm isAdmin={user.role === 'Admin'} isSubmitting={isSubmitting} onSubmit={submitIssue} submitLabel="Create issue" />
    </EditorShell>
  )
}

function ExistingIssueEditor({ issueId, user, onSubmit, isSubmitting, error }) {
  const [issue, setIssue] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let isCurrent = true
    apiRequest(`/issues/${issueId}`)
      .then(({ issue: loadedIssue }) => {
        if (isCurrent) setIssue(loadedIssue)
      })
      .catch((requestError) => {
        if (isCurrent) setLoadError(requestError.message)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [issueId])

  const canEdit = issue && (
    user.role === 'Admin' ||
    (user.role === 'Reporter' &&
      String(issue.reporter?.id || issue.reporter?._id) === String(user.id) &&
      issue.status === 'Open')
  )

  if (isLoading) {
    return <EditorShell title="Edit issue"><p aria-live="polite" className="mt-6 text-sm text-slate-500">Loading issue…</p></EditorShell>
  }
  if (loadError) {
    return <EditorShell title="Edit issue"><ErrorMessage message={loadError} /></EditorShell>
  }
  if (!canEdit) {
    return <NotAllowed />
  }

  return (
    <EditorShell title="Edit issue" description="Update the issue details and assignment.">
      {error && <ErrorMessage message={error} />}
      <IssueForm key={issue.id || issue._id} issue={issue} isAdmin={user.role === 'Admin'} isSubmitting={isSubmitting} onSubmit={onSubmit} submitLabel="Save changes" />
    </EditorShell>
  )
}

function EditorShell({ children, description, title }) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-3xl">
        <Link className="text-sm font-semibold text-indigo-600 hover:text-indigo-700" to="/issues">← Back to issues</Link>
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-2 text-sm text-slate-500">{description}</p>}
          {children}
        </section>
      </div>
    </main>
  )
}

function ErrorMessage({ message }) {
  return <p aria-live="polite" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{message}</p>
}

function NotAllowed() {
  return (
    <EditorShell title="Issue unavailable">
      <ErrorMessage message="You do not have permission to edit this issue." />
    </EditorShell>
  )
}

export default IssueEditorPage
