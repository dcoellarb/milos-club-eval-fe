import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { listBaselines } from '@/services/evalApi'
import { AIAgents } from '@/types/eval'
import type { EvalBaseline } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { CreateBaselineModal } from '@/components/CreateBaselineModal'
import { useToast } from '@/hooks/useToast'
import { formatDateTime, truncateId } from '@/utils/format'

const ALL_AGENTS = Object.values(AIAgents)

export function Baselines() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [baselines, setBaselines] = useState<EvalBaseline[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)

  // Filters
  const [agentFilter, setAgentFilter] = useState('')
  const [dimensionFilter, setDimensionFilter] = useState('')
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('')

  // Fetch baselines
  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      setLoading(true)
      setError('')
      try {
        const data = await listBaselines({
          agent: agentFilter || undefined,
          dimension: dimensionFilter || undefined,
          active: activeFilter === '' ? undefined : activeFilter === 'true',
        })
        if (!cancelled) {
          setBaselines(data.baselines)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load baselines',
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
  }, [agentFilter, dimensionFilter, activeFilter])

  const handleCreated = () => {
    setShowCreateModal(false)
    toast('info', 'Refreshing baselines…')
    // Re-trigger fetch by toggling a dependency — simplest: just refetch inline
    setLoading(true)
    listBaselines({
      agent: agentFilter || undefined,
      dimension: dimensionFilter || undefined,
      active: activeFilter === '' ? undefined : activeFilter === 'true',
    })
      .then((data) => setBaselines(data.baselines))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Failed to reload baselines',
        ),
      )
      .finally(() => setLoading(false))
  }

  const hasFilters = agentFilter || dimensionFilter || activeFilter

  const resetFilters = () => {
    setAgentFilter('')
    setDimensionFilter('')
    setActiveFilter('')
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Quality Baselines
        </h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + Create Baseline
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Agents</option>
          {ALL_AGENTS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={dimensionFilter}
          onChange={(e) => setDimensionFilter(e.target.value)}
          placeholder="Filter by dimension…"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400"
        />

        <select
          value={activeFilter}
          onChange={(e) =>
            setActiveFilter(e.target.value as '' | 'true' | 'false')
          }
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">Active: All</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>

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
          <LoadingSpinner message="Loading baselines…" />
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      ) : baselines.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          No baselines found.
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
        <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Agent
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Dimension
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Metric
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Threshold
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Run ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Approved By
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Active
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                  Created
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
              {baselines.map((b) => (
                <tr
                  key={b.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <td className="px-4 py-3">
                    <StatusBadge status={b.agent} />
                  </td>
                  <td className="px-4 py-3 font-mono text-sm text-gray-800 dark:text-gray-200">
                    {b.dimension}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                    {b.metric.replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm text-gray-800 dark:text-gray-200">
                    {b.threshold.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {b.runId ? (
                      <Link
                        to={`/runs/${b.runId}`}
                        className="font-mono text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {truncateId(b.runId)}
                      </Link>
                    ) : (
                      <span className="text-gray-400 dark:text-gray-500">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                    {b.approvedBy ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-center text-sm">
                    {b.active ? (
                      <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                    {formatDateTime(b.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create baseline modal */}
      <CreateBaselineModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleCreated}
      />
    </div>
  )
}
