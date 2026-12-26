import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getRun, getRunProgress, cancelRun } from '@/services/evalApi'
import type { EvalRun, RunProgress } from '@/types/eval'
import { EvalRunStatus } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/hooks/useToast'
import {
  formatDuration,
  formatDateTime,
  formatPercent,
  truncateId,
} from '@/utils/format'

const TERMINAL_STATUSES: string[] = [
  EvalRunStatus.COMPLETED,
  EvalRunStatus.FAILED,
  EvalRunStatus.CANCELLED,
]

export function RunDetail() {
  const { runId } = useParams<{ runId: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [run, setRun] = useState<EvalRun | null>(null)
  const [progress, setProgress] = useState<RunProgress | null>(null)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Polling helpers (declared before effects that use them) ──────
  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  // ── Fetch run detail ───────────────────────────────────────────────
  const fetchRun = useCallback(async () => {
    if (!runId) return null
    try {
      const data = await getRun(runId)
      setRun(data)
      return data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load run')
      return null
    }
  }, [runId])

  const startPolling = useCallback(() => {
    if (pollRef.current) return
    pollRef.current = setInterval(async () => {
      if (!runId) return
      try {
        const prog = await getRunProgress(runId)
        setProgress(prog)
        if (TERMINAL_STATUSES.includes(prog.status)) {
          stopPolling()
          await fetchRun()
        }
      } catch {
        // Silently ignore poll errors
      }
    }, 3000)
  }, [runId, fetchRun, stopPolling])

  useEffect(() => {
    let cancelled = false
    async function init() {
      const data = await fetchRun()
      if (cancelled) return
      setLoading(false)
      if (data && !TERMINAL_STATUSES.includes(data.status)) {
        startPolling()
      }
    }
    init()
    return () => {
      cancelled = true
      stopPolling()
    }
  }, [fetchRun, startPolling, stopPolling])

  // ── Cancel run ─────────────────────────────────────────────────────
  const handleCancel = async () => {
    if (!runId) return
    setCancelling(true)
    try {
      await cancelRun(runId)
      toast('success', 'Run cancelled')
      stopPolling()
      await fetchRun()
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to cancel run')
    } finally {
      setCancelling(false)
      setShowCancelConfirm(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading run…" />
      </div>
    )
  }

  if (error || !run) {
    return (
      <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
        {error || 'Run not found'}
      </div>
    )
  }

  const isRunning = !TERMINAL_STATUSES.includes(run.status)
  const currentProgress = progress ?? {
    total: run.totalScenarios,
    completed: run.successfulExecutions + run.failedExecutions + run.erroredExecutions,
    failed: run.failedExecutions,
    errored: run.erroredExecutions,
    percentComplete:
      run.totalScenarios > 0
        ? ((run.successfulExecutions + run.failedExecutions + run.erroredExecutions) /
            run.totalScenarios) *
          100
        : 0,
  }

  // Parse metrics from run.metrics JSON field
  const metrics = run.metrics as {
    passRate?: number
    byDimension?: Record<string, number>
    byAgent?: Record<string, number>
  } | null

  return (
    <div className="space-y-6">
      {/* Breadcrumb + header */}
      <div>
        <nav className="mb-2 text-sm text-gray-500 dark:text-gray-400">
          <Link
            to="/runs"
            className="hover:text-blue-600 dark:hover:text-blue-400"
          >
            Runs
          </Link>
          <span className="mx-2">›</span>
          <span className="text-gray-700 dark:text-gray-200">
            Run {truncateId(run.id)}
          </span>
        </nav>

        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <StatusBadge status={run.status} className="text-sm" />
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {run.live ? 'Live' : 'Mocked'}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
              {run.startedAt && (
                <span>Started: {formatDateTime(run.startedAt)}</span>
              )}
              {run.completedAt && (
                <span>Completed: {formatDateTime(run.completedAt)}</span>
              )}
              {run.totalDurationMs > 0 && (
                <span>Duration: {formatDuration(run.totalDurationMs)}</span>
              )}
              <span>
                Tokens: {run.totalInputTokens.toLocaleString()} in /{' '}
                {run.totalOutputTokens.toLocaleString()} out
              </span>
            </div>
          </div>

          {isRunning && (
            <button
              onClick={() => setShowCancelConfirm(true)}
              disabled={cancelling}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              Cancel Run
            </button>
          )}
        </div>
      </div>

      {/* Progress bar (if running) */}
      {isRunning && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-blue-800 dark:text-blue-200">
              Running…
            </span>
            <span className="text-blue-600 dark:text-blue-300">
              {currentProgress.completed}/{currentProgress.total} scenarios (
              {currentProgress.percentComplete.toFixed(0)}%)
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-blue-200 dark:bg-blue-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500 dark:bg-blue-400"
              style={{
                width: `${Math.min(currentProgress.percentComplete, 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Metrics summary */}
      <div className="grid grid-cols-3 gap-4">
        {/* Overall */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
          <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Overall
          </h3>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {run.totalScenarios > 0
              ? formatPercent(
                  run.successfulExecutions / run.totalScenarios,
                )
              : '—'}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            pass rate
          </p>
          <div className="mt-3 flex gap-4 text-sm">
            <span className="text-green-600 dark:text-green-400">
              ✅ {run.successfulExecutions}
            </span>
            <span className="text-red-600 dark:text-red-400">
              ❌ {run.failedExecutions}
            </span>
            <span className="text-orange-600 dark:text-orange-400">
              ⚠️ {run.erroredExecutions}
            </span>
          </div>
        </div>

        {/* By Dimension */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
          <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            By Dimension
          </h3>
          {metrics?.byDimension &&
          Object.keys(metrics.byDimension).length > 0 ? (
            <div className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {Object.entries(metrics.byDimension).map(([dim, rate]) => (
                <div
                  key={dim}
                  className="flex justify-between text-gray-700 dark:text-gray-300"
                >
                  <span>{dim}</span>
                  <span className="font-mono">
                    {formatPercent(rate as number)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500">
              No dimension data
            </p>
          )}
        </div>

        {/* By Agent */}
        <div className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
          <h3 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            By Agent
          </h3>
          {metrics?.byAgent &&
          Object.keys(metrics.byAgent).length > 0 ? (
            <div className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {Object.entries(metrics.byAgent).map(([agent, rate]) => (
                <div
                  key={agent}
                  className="flex justify-between text-gray-700 dark:text-gray-300"
                >
                  <span>{agent}</span>
                  <span className="font-mono">
                    {formatPercent(rate as number)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500">
              No agent data
            </p>
          )}
        </div>
      </div>

      {/* Executions table */}
      <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="border-b border-gray-200 px-5 py-3 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            Executions ({run.executions?.length ?? 0})
          </h2>
        </div>
        {!run.executions || run.executions.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
            No executions yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Scenario
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Agent
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Duration
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Tokens
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {run.executions.map((exec) => (
                  <tr
                    key={exec.id}
                    onClick={() =>
                      navigate(
                        `/runs/${run.id}/executions/${exec.id}`,
                      )
                    }
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <td className="px-4 py-2.5 text-sm text-gray-800 dark:text-gray-200">
                      {exec.scenario?.scenarioKey ?? truncateId(exec.scenarioId)}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600 dark:text-gray-400">
                      {exec.scenario?.agent ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={exec.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right text-sm text-gray-500 dark:text-gray-400">
                      {exec.durationMs != null
                        ? formatDuration(exec.durationMs)
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-sm text-gray-500 dark:text-gray-400">
                      {(exec.inputTokens + exec.outputTokens).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        to={`/runs/${run.id}/executions/${exec.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showCancelConfirm}
        title="Cancel Run"
        message="Are you sure you want to cancel this evaluation run? Running executions will be stopped."
        confirmLabel="Cancel Run"
        variant="danger"
        onConfirm={handleCancel}
        onCancel={() => setShowCancelConfirm(false)}
      />
    </div>
  )
}
