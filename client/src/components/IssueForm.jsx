import { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api.js'
import { issueCategories, issuePriorities, issueStatuses } from '../lib/issues.js'

const emptyIssue = {
  title: '',
  description: '',
  category: issueCategories[0],
  priority: 'Medium',
  status: 'Open',
  assignedTechnician: '',
  dueDate: '',
  tags: '',
}

function IssueForm({ issue, isAdmin, isSubmitting, onSubmit, submitLabel }) {
  const [form, setForm] = useState(() => issue ? {
    title: issue.title || '',
    description: issue.description || '',
    category: issue.category || issueCategories[0],
    priority: issue.priority || 'Medium',
    status: issue.status || 'Open',
    assignedTechnician: issue.assignedTechnician?.id || issue.assignedTechnician?._id || '',
    dueDate: issue.dueDate ? new Date(issue.dueDate).toISOString().slice(0, 10) : '',
    tags: issue.tags?.join(', ') || '',
  } : emptyIssue)
  const [technicians, setTechnicians] = useState([])
  const [techniciansError, setTechniciansError] = useState('')

  useEffect(() => {
    if (!isAdmin) {
      return
    }

    let isCurrent = true
    apiRequest('/users')
      .then(({ users }) => {
        if (isCurrent) {
          setTechnicians(users.filter((user) => user.role === 'Technician'))
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setTechniciansError(error.message)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [isAdmin])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      title: form.title,
      description: form.description,
      category: form.category,
      priority: form.priority,
      dueDate: form.dueDate || null,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      ...(isAdmin
        ? {
            status: form.status,
            assignedTechnician: form.assignedTechnician || null,
          }
        : {}),
    })
  }

  return (
    <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-title">
          Title
        </label>
        <input
          autoFocus
          className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id="issue-title"
          maxLength="120"
          minLength="3"
          name="title"
          onChange={updateField}
          required
          value={form.title}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-description">
          Description
        </label>
        <textarea
          className="min-h-36 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id="issue-description"
          maxLength="5000"
          minLength="10"
          name="description"
          onChange={updateField}
          required
          value={form.description}
        />
      </div>

      <div className={`grid gap-4 ${isAdmin ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-category">
            Category
          </label>
          <select
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="issue-category"
            name="category"
            onChange={updateField}
            value={form.category}
          >
            {issueCategories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-priority">
            Priority
          </label>
          <select
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id="issue-priority"
            name="priority"
            onChange={updateField}
            value={form.priority}
          >
            {issuePriorities.map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
        </div>
        {isAdmin && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-status">
              Status
            </label>
            <select
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="issue-status"
              name="status"
              onChange={updateField}
              value={form.status}
            >
              {issueStatuses.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>
        )}
        {isAdmin && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="issue-technician">
              Assign technician
            </label>
            <select
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="issue-technician"
              name="assignedTechnician"
              onChange={updateField}
              value={form.assignedTechnician}
            >
              <option value="">Unassigned</option>
              {technicians.map((technician) => (
                <option key={technician.id} value={technician.id}>{technician.name}</option>
              ))}
            </select>
            {techniciansError && (
              <p className="mt-1 text-xs text-rose-700" role="alert">{techniciansError}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Due date</span>
          <input
            className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            name="dueDate"
            onChange={updateField}
            type="date"
            value={form.dueDate}
          />
        </label>
        <label>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Tags</span>
          <input
            className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            maxLength="330"
            name="tags"
            onChange={updateField}
            placeholder="Comma-separated, up to 10"
            value={form.tags}
          />
          <span className="mt-1 block text-xs text-slate-500">Each tag can contain up to 30 characters.</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
        <button
          className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

export default IssueForm
