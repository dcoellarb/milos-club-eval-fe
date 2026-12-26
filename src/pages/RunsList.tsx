import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { listRuns, createRun } from '@/services/evalApi'
import type { EvalRun, CreateRunRequest } from '@/types/eval'
import { EvalRunStatus } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { NewRunModal } from '@/components/NewRunModal'
import { useToast } from '@/hooks/useToast'
import {
  formatDuration,
  formatDateTime,
  truncateId,
} from '@/utils/format'

const PAGE_SIZE = 20
const STATUS_OPTIONS = ['', ...Object.values(EvalRunStatus)] as const

export function RunsList() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [showNewRun, setShowNewRun] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function fetchRuns() {
      setLoading(true)
      setError('')
      try {
        const data = await listRuns({
          status: statusFilter || undefined,
          limit: PAGE_SIZE,
          offset,
        })
        if (!cancelled) {
          setRuns(data.runs)
          setTotal(data.total)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load runs')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchRuns()
    return () => { cancelled = true }
  }, [statusFilter, offset])

  const handleFilterChange = (status: string) => {
    setStatusFilter(status)
    setOffset(0)
  }

  const handleCreateRun = async (request: CreateRunRequest) => {
    const result = await createRun(request)
    toast('success', `Run created with ${result.totalScenarios} scenarios`)
    setShowNewRun(false)
    navigate(`/runs/${result.runId}`)
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Evaluation Runs
        </h1>
        <button
          onClick={() => setShowNewRun(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          New Run
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select
          value={statusFilter}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.filter(Boolean).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <LoadingSpinner message="Loading runs…" />
        </div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      ) : runs.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
          No runs found.{' '}
          {statusFilter && (
            <button
              onClick={() => handleFilterChange('')}
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Type
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Scenarios
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    ✅ Pass
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    ❌ Fail
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    ⚠️ Error
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Duration
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => navigate(`/runs/${run.id}`)}
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <td className="px-4 py-3 font-mono text-sm text-blue-600 dark:text-blue-400">
                      {truncateId(run.id)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={run.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                      {run.live ? 'Live' : 'Mocked'}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-700 dark:text-gray-300">
                      {run.totalScenarios}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-green-600 dark:text-green-400">
                      {run.successfulExecutions}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-red-600 dark:text-red-400">
                      {run.failedExecutions}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-orange-600 dark:text-orange-400">
                      {run.erroredExecutions}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-500 dark:text-gray-400">
                      {run.totalDurationMs > 0
                        ? formatDuration(run.totalDurationMs)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-500 dark:text-gray-400">
                      {formatDateTime(run.createdAt)}
                    </td>
                  </tr>
                ))}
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

      <NewRunModal
        open={showNewRun}
        onClose={() => setShowNewRun(false)}
        onSubmit={handleCreateRun}
      />
    </div>
  )
}
