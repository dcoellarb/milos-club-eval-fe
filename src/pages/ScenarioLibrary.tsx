import { useState, useEffect, useRef } from 'react'
import { listScenarios, exportScenarios } from '@/services/evalApi'
import { AIAgents } from '@/types/eval'
import type { EvalScenario } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { useToast } from '@/hooks/useToast'

const ALL_AGENTS = Object.values(AIAgents)
const ALL_CATEGORIES = [
  'functional_task_success',
  'safety',
  'adversarial',
  'edge_case',
  'error_recovery',
  'regression',
]
const ALL_LANGUAGES = ['en', 'es']
const ALL_RISK_LEVELS = ['functional', 'safety']
const PAGE_SIZE = 50

export function ScenarioLibrary() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [scenarios, setScenarios] = useState<EvalScenario[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  // Filters
  const [agent, setAgent] = useState('')
  const [category, setCategory] = useState('')
  const [language, setLanguage] = useState('')
  const [riskLevel, setRiskLevel] = useState('')
  const [heldOut, setHeldOut] = useState<'' | 'true' | 'false'>('')
  const [search, setSearch] = useState('')

  // Debounce search
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(search)
      setOffset(0)
    }, 300)
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    }
  }, [search])

  // Fetch scenarios
  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      setLoading(true)
      setError('')
      try {
        const data = await listScenarios({
          agent: agent || undefined,
          category: category || undefined,
          language: language || undefined,
          riskLevel: riskLevel || undefined,
          heldOut: heldOut === '' ? undefined : heldOut === 'true',
          limit: PAGE_SIZE,
          offset,
        })
        if (!cancelled) {
          // Client-side search filter (API may not support text search)
          const filtered = debouncedSearch
            ? data.scenarios.filter(
                (s) =>
                  s.name
                    .toLowerCase()
                    .includes(debouncedSearch.toLowerCase()) ||
                  s.scenarioKey
                    .toLowerCase()
                    .includes(debouncedSearch.toLowerCase()),
              )
            : data.scenarios
          setScenarios(filtered)
          setTotal(debouncedSearch ? filtered.length : data.total)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load scenarios',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchData()
    return () => {
      cancelled = true
    }
  }, [agent, category, language, riskLevel, heldOut, offset, debouncedSearch])

  const handleExport = async () => {
    setExporting(true)
    try {
      const data = await exportScenarios({
        agent: agent || undefined,
        category: category || undefined,
        language: language || undefined,
        riskLevel: riskLevel || undefined,
        heldOut: heldOut === '' ? undefined : heldOut === 'true',
      })
      // Download as JSON file
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `scenarios-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast('success', `Exported ${data.total} scenarios`)
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Export failed',
      )
    } finally {
      setExporting(false)
    }
  }

  const resetFilters = () => {
    setAgent('')
    setCategory('')
    setLanguage('')
    setRiskLevel('')
    setHeldOut('')
    setSearch('')
    setOffset(0)
  }

  const hasFilters =
    agent || category || language || riskLevel || heldOut || search

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Scenario Library
        </h1>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          {exporting && (
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-400 border-t-gray-700 dark:border-gray-500 dark:border-t-gray-200" />
          )}
          Export JSON
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={agent}
          onChange={(e) => {
            setAgent(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Agents</option>
          {ALL_AGENTS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, ' ')}
            </option>
          ))}
        </select>

        <select
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Languages</option>
          {ALL_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </select>

        <select
          value={riskLevel}
          onChange={(e) => {
            setRiskLevel(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Risk Levels</option>
          {ALL_RISK_LEVELS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          value={heldOut}
          onChange={(e) => {
            setHeldOut(e.target.value as '' | 'true' | 'false')
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">Held Out: All</option>
          <option value="true">Held Out: Yes</option>
          <option value="false">Held Out: No</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or key…"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400"
        />

        {hasFilters && (
          <button
            onClick={resetFilters}
            className="text-sm text-blue-600 hover:underline dark:text-blue-400"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <LoadingSpinner message="Loading scenarios…" />
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      ) : scenarios.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          No scenarios found.
          {hasFilters && (
            <>
              {' '}
              <button
                onClick={resetFilters}
                className="text-blue-600 hover:underline dark:text-blue-400"
              >
                Clear filters
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Key
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Agent
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Category
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Lang
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Risk
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Difficulty
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Held Out
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                {scenarios.map((s) => (
                  <ScenarioRow
                    key={s.id}
                    scenario={s}
                    expanded={expandedId === s.id}
                    onToggle={() =>
                      setExpandedId(expandedId === s.id ? null : s.id)
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>

          {!debouncedSearch && (
            <Pagination
              total={total}
              limit={PAGE_SIZE}
              offset={offset}
              onChange={setOffset}
            />
          )}
        </>
      )}
    </div>
  )
}

// ── Scenario row with inline expansion ───────────────────────────────

function ScenarioRow({
  scenario,
  expanded,
  onToggle,
}: {
  scenario: EvalScenario
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
      >
        <td className="px-4 py-3 font-mono text-sm text-blue-600 dark:text-blue-400">
          {scenario.scenarioKey}
        </td>
        <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-800 dark:text-gray-200">
          {scenario.name}
        </td>
        <td className="px-4 py-3">
          <StatusBadge status={scenario.agent} />
        </td>
        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
          {scenario.category.replace(/_/g, ' ')}
        </td>
        <td className="px-4 py-3 text-sm text-gray-600 uppercase dark:text-gray-400">
          {scenario.language}
        </td>
        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
          {scenario.riskLevel}
        </td>
        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
          {scenario.difficulty}
        </td>
        <td className="px-4 py-3 text-center text-sm">
          {scenario.heldOut ? (
            <span className="text-green-600 dark:text-green-400">✓</span>
          ) : (
            <span className="text-gray-300 dark:text-gray-600">—</span>
          )}
        </td>
      </tr>
      {expanded && (
        <tr className="bg-gray-50 dark:bg-gray-800/50">
          <td colSpan={8} className="px-6 py-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Description:
                </span>
                <p className="mt-1 text-gray-600 dark:text-gray-400">
                  {scenario.description || '—'}
                </p>
              </div>
              <div className="space-y-2">
                {scenario.additionalCategories.length > 0 && (
                  <div>
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      Additional Categories:
                    </span>
                    <span className="ml-2 text-gray-600 dark:text-gray-400">
                      {scenario.additionalCategories.join(', ')}
                    </span>
                  </div>
                )}
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    Source:
                  </span>
                  <span className="ml-2 text-gray-600 dark:text-gray-400">
                    {scenario.source}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    Requires Live LLM:
                  </span>
                  <span className="ml-2 text-gray-600 dark:text-gray-400">
                    {scenario.requiresLiveLLM ? 'Yes' : 'No'}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    Version:
                  </span>
                  <span className="ml-2 text-gray-600 dark:text-gray-400">
                    {scenario.version}
                  </span>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
