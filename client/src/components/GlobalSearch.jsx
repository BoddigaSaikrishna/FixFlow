import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import Icon from './Icon.jsx'

function GlobalSearch() {
  const navigate = useNavigate()
  const containerRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ issues: [], users: [] })
  const [completedQuery, setCompletedQuery] = useState('')
  const [loadingQuery, setLoadingQuery] = useState('')
  const [error, setError] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [retryCount, setRetryCount] = useState(0)

  const trimmedQuery = query.trim()
  const resultItems = useMemo(() => [
    ...results.issues.map((issue) => ({ type: 'issue', value: issue })),
    ...results.users.map((user) => ({ type: 'user', value: user })),
  ], [results])
  const isSearching = trimmedQuery.length >= 2 &&
    (loadingQuery === trimmedQuery || completedQuery !== trimmedQuery)
  const showResults = isOpen && trimmedQuery.length > 0

  useEffect(() => {
    let isCurrent = true
    const searchTerm = trimmedQuery

    if (searchTerm.length < 2) {
      const timerId = window.setTimeout(() => {
        if (isCurrent) {
          setResults({ issues: [], users: [] })
          setCompletedQuery('')
          setLoadingQuery('')
          setError('')
        }
      }, 0)
      return () => {
        isCurrent = false
        window.clearTimeout(timerId)
      }
    }

    const timerId = window.setTimeout(async () => {
      setLoadingQuery(searchTerm)
      setError('')
      try {
        const response = await apiRequest(`/search?q=${encodeURIComponent(searchTerm)}`)
        if (isCurrent) {
          setResults({ issues: response.issues, users: response.users })
          setCompletedQuery(searchTerm)
        }
      } catch (requestError) {
        if (isCurrent) {
          setError(requestError.message)
          setCompletedQuery(searchTerm)
        }
      } finally {
        if (isCurrent) setLoadingQuery('')
      }
    }, 250)

    return () => {
      isCurrent = false
      window.clearTimeout(timerId)
    }
  }, [retryCount, trimmedQuery])

  useEffect(() => {
    if (!isOpen) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        inputRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  function openResult(item) {
    setIsOpen(false)
    setQuery('')
    if (item.type === 'issue') {
      navigate(`/issues/${item.value.id}`)
    } else {
      navigate(`/team?member=${encodeURIComponent(item.value.id)}`)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' && showResults) {
      event.preventDefault()
      setActiveIndex((index) => Math.min(index + 1, resultItems.length - 1))
    } else if (event.key === 'ArrowUp' && showResults) {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && activeIndex >= 0 && resultItems[activeIndex]) {
      event.preventDefault()
      openResult(resultItems[activeIndex])
    }
  }

  return (
    <div className="relative min-w-0 flex-1 md:max-w-md" ref={containerRef}>
      <label className="relative block w-full">
        <span className="sr-only">Search issues and team members</span>
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400"
          name="search"
        />
        <input
          aria-activedescendant={activeIndex >= 0 ? `global-search-result-${activeIndex}` : undefined}
          aria-autocomplete="list"
          aria-controls="global-search-results"
          aria-expanded={showResults}
          autoComplete="off"
          className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100 sm:pr-4"
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(-1)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search issues, people…"
          ref={inputRef}
          role="combobox"
          type="search"
          value={query}
        />
      </label>

      {showResults && (
        <div
          className="absolute left-0 right-0 z-50 mt-2 max-h-[min(28rem,70vh)] min-w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white py-2 shadow-xl shadow-slate-900/10"
          id="global-search-results"
          role="listbox"
        >
          {trimmedQuery.length < 2 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              Enter at least 2 characters to search.
            </p>
          ) : isSearching ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500" role="status">
              Searching issues and team…
            </p>
          ) : error ? (
            <div className="px-4 py-4">
              <p className="text-sm text-rose-700" role="alert">Search failed: {error}</p>
              <button
                className="mt-2 text-sm font-semibold text-indigo-600 underline"
                onClick={() => setRetryCount((count) => count + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : resultItems.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              No issues or team members match &ldquo;{trimmedQuery}&rdquo;.
            </p>
          ) : (
            <>
              {results.issues.length > 0 && (
                <ResultGroup
                  activeIndex={activeIndex}
                  items={resultItems}
                  onSelect={openResult}
                  startIndex={0}
                  title="Issues"
                  type="issue"
                />
              )}
              {results.users.length > 0 && (
                <ResultGroup
                  activeIndex={activeIndex}
                  items={resultItems}
                  onSelect={openResult}
                  startIndex={results.issues.length}
                  title="Team members"
                  type="user"
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function ResultGroup({ activeIndex, items, onSelect, startIndex, title, type }) {
  const groupItems = items.filter((item) => item.type === type)

  return (
    <section aria-label={title}>
      <h2 className="px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {title}
      </h2>
      {groupItems.map((item, index) => {
        const itemIndex = startIndex + index
        const label = type === 'issue'
          ? item.value.title
          : item.value.name
        const detail = type === 'issue'
          ? `#${item.value.id.slice(-8)} · ${item.value.status} · ${item.value.priority}`
          : item.value.role

        return (
          <button
            aria-selected={activeIndex === itemIndex}
            className={`block w-full px-4 py-2.5 text-left ${
              activeIndex === itemIndex ? 'bg-indigo-50' : 'hover:bg-slate-50'
            }`}
            id={`global-search-result-${itemIndex}`}
            key={`${type}-${item.value.id}`}
            onClick={() => onSelect(item)}
            role="option"
            type="button"
          >
            <span className="block truncate text-sm font-medium text-slate-800">{label}</span>
            <span className="mt-0.5 block truncate text-xs text-slate-500">{detail}</span>
          </button>
        )
      })}
    </section>
  )
}

export default GlobalSearch
