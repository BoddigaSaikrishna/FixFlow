import { issueCategories, issuePriorities, issueStatuses } from '../lib/analytics.js'

function AnalyticsFilters({ filters, onChange, showTechnicianFilter, technicians }) {
  return (
    <section aria-label="Analytics filters" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
      <label>
        <span className="mb-1 block text-xs font-medium text-slate-600">From</span>
        <input
          className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
          max={filters.to}
          name="from"
          onChange={onChange}
          required
          type="date"
          value={filters.from}
        />
      </label>
      <label>
        <span className="mb-1 block text-xs font-medium text-slate-600">To</span>
        <input
          className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
          min={filters.from}
          name="to"
          onChange={onChange}
          required
          type="date"
          value={filters.to}
        />
      </label>
      <FilterSelect label="Status" name="status" onChange={onChange} options={issueStatuses} value={filters.status} />
      <FilterSelect label="Priority" name="priority" onChange={onChange} options={issuePriorities} value={filters.priority} />
      <FilterSelect label="Category" name="category" onChange={onChange} options={issueCategories} value={filters.category} />
      {showTechnicianFilter && (
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-600">Assigned technician</span>
          <select
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            name="assignedTechnician"
            onChange={onChange}
            value={filters.assignedTechnician}
          >
            <option value="">All technicians</option>
            {technicians.map((technician) => (
              <option key={technician.technicianId} value={technician.technicianId}>
                {technician.technicianName}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  )
}

function FilterSelect({ label, name, onChange, options, value }) {
  return (
    <label>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <select
        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
        name={name}
        onChange={onChange}
        value={value}
      >
        <option value="">All</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  )
}

export default AnalyticsFilters
