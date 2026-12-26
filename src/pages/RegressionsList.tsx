import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { listRegressionCandidates } from '@/services/evalApi'
import { AIAgents } from '@/types/eval'
import type { EvalRegressionCandidate } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { formatDateTime } from '@/utils/format'

const ALL_AGENTS = Object.values(AIAgents)
const STATUSES = ['open', 'confirmed', 'rejected', 'exported', 'resolved']
const SEVERITIES = ['low', 'medium', 'high', 'critical']
const PAGE_SIZE = 50

export function RegressionsList() {
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [candidates, setCandidates] = useState<EvalRegressionCandidate[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)

  // Filters
  const [statusFilter, setStatusFilter] = useState('')
  const [agentFilter, setAgentFilter] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [runIdFilter, setRunIdFilter] = useState('')

  // Fetch data
  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      setLoading(true)
      setError('')
      try {
        const data = await listRegressionCandidates({
          status: statusFilter || undefined,
          agent: agentFilter || undefined,
          severity: severityFilter || undefined,
          runId: runIdFilter || undefined,
          limit: PAGE_SIZE,
          offset,
        })
        if (!cancelled) {
          setCandidates(data.candidates)
          setTotal(data.total)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load regression candidates',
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
  }, [statusFilter, agentFilter, severityFilter, runIdFilter, offset])

  const hasFilters =
    statusFilter || agentFilter || severityFilter || runIdFilter

  const resetFilters = () => {
    setStatusFilter('')
    setAgentFilter('')
    setSeverityFilter('')
    setRunIdFilter('')
    setOffset(0)
  }

  const computeDelta = (candidate: EvalRegressionCandidate): string | null => {
    if (candidate.baselineValue == null || candidate.currentValue == null)
      return null
    const delta = candidate.currentValue - candidate.baselineValue
    const pct = (delta * 100).toFixed(1)
    return delta >= 0 ? `+${pct}%` : `${pct}%`
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
        Regression Candidates
      </h1>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>

        <select
          value={agentFilter}
          onChange={(e) => {
            setAgentFilter(e.target.value)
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
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value)
            setOffset(0)
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={runIdFilter}
          onChange={(e) => {
            setRunIdFilter(e.target.value)
            setOffset(0)
          }}
          placeholder="Filter by Run ID…"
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
          <LoadingSpinner message="Loading regression candidates…" />
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      ) : candidates.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          No regression candidates found.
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
                    Scenario Key
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Agent
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Dimension
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Severity
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Baseline
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Current
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Delta
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                {candidates.map((c) => {
                  const delta = computeDelta(c)
                  const isNegative =
                    c.baselineValue != null &&
                    c.currentValue != null &&
                    c.currentValue < c.baselineValue

                  return (
                    <tr
                      key={c.id}
                      onClick={() => navigate(`/regressions/${c.id}`)}
                      className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <td className="px-4 py-3 font-mono text-sm text-blue-600 dark:text-blue-400">
                        {c.scenarioKey}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.agent} />
                      </td>
                      <td className="px-4 py-3 font-mono text-sm text-gray-800 dark:text-gray-200">
                        {c.dimension}
                      </td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={c.severity} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-gray-600 dark:text-gray-400">
                        {c.baselineValue != null
                          ? (c.baselineValue * 100).toFixed(1) + '%'
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-gray-600 dark:text-gray-400">
                        {c.currentValue != null
                          ? (c.currentValue * 100).toFixed(1) + '%'
                          : '—'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-sm font-medium ${
                          isNegative
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        {delta ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {formatDateTime(c.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            total={total}
            limit={PAGE_SIZE}
            offset={offset}
            onChange={setOffset}
          />
        </>
      )}
    </div>
  )
}
