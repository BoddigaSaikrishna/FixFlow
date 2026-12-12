import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../lib/api.js'
import { formatIssueDate } from '../lib/issues.js'

const MAX_COMMENT_LENGTH = 2000

function IssueComments({ issueId, user }) {
  const [comments, setComments] = useState([])
  const [draft, setDraft] = useState('')
  const [editDraft, setEditDraft] = useState('')
  const [editingId, setEditingId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadComments = useCallback(async () => {
    setError('')
    try {
      const { comments: loadedComments } = await apiRequest(
        `/issues/${issueId}/comments?limit=100`,
      )
      setComments(loadedComments)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }, [issueId])

  useEffect(() => {
    let isCurrent = true
    apiRequest(`/issues/${issueId}/comments?limit=100`)
      .then(({ comments: loadedComments }) => {
        if (isCurrent) setComments(loadedComments)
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
  }, [issueId])

  async function createComment(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await apiRequest(`/issues/${issueId}/comments`, {
        method: 'POST',
        body: { text: draft },
      })
      setDraft('')
      await loadComments()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  function beginEdit(comment) {
    setEditingId(comment.id || comment._id)
    setEditDraft(comment.text)
    setError('')
  }

  async function saveEdit(commentId) {
    setError('')
    setIsSubmitting(true)
    try {
      await apiRequest(`/comments/${commentId}`, {
        method: 'PATCH',
        body: { text: editDraft },
      })
      setEditingId('')
      setEditDraft('')
      await loadComments()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function deleteComment(commentId) {
    if (!window.confirm('Delete this comment?')) return

    setError('')
    setIsSubmitting(true)
    try {
      await apiRequest(`/comments/${commentId}`, { method: 'DELETE' })
      if (editingId === commentId) {
        setEditingId('')
        setEditDraft('')
      }
      await loadComments()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section aria-labelledby="issue-comments-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900" id="issue-comments-title">Comments</h2>
          <p className="mt-1 text-sm text-slate-500">Share updates with people who can access this issue.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          {isLoading ? '…' : comments.length}
        </span>
      </div>

      {error && (
        <p aria-live="polite" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}

      <form className="mt-5" onSubmit={createComment}>
        <label className="sr-only" htmlFor="new-issue-comment">Add a comment</label>
        <textarea
          className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id="new-issue-comment"
          maxLength={MAX_COMMENT_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write an update…"
          required
          value={draft}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">{draft.length}/{MAX_COMMENT_LENGTH}</span>
          <button
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSubmitting || !draft.trim() || draft.length > MAX_COMMENT_LENGTH}
            type="submit"
          >
            {isSubmitting ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </form>

      <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
        {isLoading ? (
          <p aria-live="polite" className="py-8 text-center text-sm text-slate-500">Loading comments…</p>
        ) : error ? null : comments.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No comments yet. Add the first update above.</p>
        ) : comments.map((comment) => {
          const commentId = comment.id || comment._id
          const isAuthor = String(comment.author?.id || comment.author?._id) === String(user.id)
          const canModerate = user.role === 'Admin' || isAuthor

          return (
            <article className="py-4 first:pt-4" key={commentId}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{comment.author?.name || 'FixFlow user'}</p>
                  <time className="mt-0.5 block text-xs text-slate-400" dateTime={comment.createdAt}>
                    {formatIssueDate(comment.createdAt)}
                    {comment.updatedAt !== comment.createdAt && ' · edited'}
                  </time>
                </div>
                {canModerate && editingId !== commentId && (
                  <div className="flex gap-3">
                    <button className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50" disabled={isSubmitting} onClick={() => beginEdit(comment)} type="button">
                      Edit
                    </button>
                    <button className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50" disabled={isSubmitting} onClick={() => deleteComment(commentId)} type="button">
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {editingId === commentId ? (
                <div className="mt-3">
                  <label className="sr-only" htmlFor={`edit-comment-${commentId}`}>Edit comment</label>
                  <textarea
                    className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    id={`edit-comment-${commentId}`}
                    maxLength={MAX_COMMENT_LENGTH}
                    onChange={(event) => setEditDraft(event.target.value)}
                    value={editDraft}
                  />
                  <div className="mt-2 flex gap-2">
                    <button className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50" disabled={isSubmitting || !editDraft.trim()} onClick={() => saveEdit(commentId)} type="button">
                      {isSubmitting ? 'Saving…' : 'Save'}
                    </button>
                    <button className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600" onClick={() => setEditingId('')} type="button">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{comment.text}</p>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default IssueComments
