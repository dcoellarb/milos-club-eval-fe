import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  listRuns,
  getMetrics,
  listRegressionCandidates,
  listBaselines,
  createRun,
} from '@/services/evalApi'
import type {
  EvalRun,
  AggregatedMetrics,
  CreateRunRequest,
} from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { NewRunModal } from '@/components/NewRunModal'
import { useToast } from '@/hooks/useToast'
import {
  formatDuration,
  formatRelativeTime,
  formatPercent,
} from '@/utils/format'

export function Dashboard() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [totalRuns, setTotalRuns] = useState(0)
  const [metrics, setMetrics] = useState<AggregatedMetrics | null>(null)
  const [activeBaselinesCount, setActiveBaselinesCount] = useState(0)
  const [openRegressionsCount, setOpenRegressionsCount] = useState(0)
  const [showNewRun, setShowNewRun] = useState(false)

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [runsData, metricsData, regressionsData, baselinesData] =
          await Promise.all([
            listRuns({ limit: 10 }),
            getMetrics().catch(() => null),
            listRegressionCandidates({ status: 'open', limit: 1 }),
            listBaselines({ active: true }),
          ])
        setRuns(runsData.runs)
        setTotalRuns(runsData.total)
        setMetrics(metricsData)
        setOpenRegressionsCount(regressionsData.total)
        setActiveBaselinesCount(baselinesData.baselines.length)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard')
      } finally {
        setLoading(false)
      }
    }
    fetchDashboard()
  }, [])

  const handleCreateRun = async (request: CreateRunRequest) => {
    const result = await createRun(request)
    toast('success', `Run created with ${result.totalScenarios} scenarios`)
    setShowNewRun(false)
    navigate(`/runs/${result.runId}`)
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading dashboard…" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Dashboard
        </h1>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/uat')}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            UAT Session
          </button>
          <button
            onClick={() => setShowNewRun(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            New Run
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4">
        <SummaryCard
          label="Total Runs"
          value={String(totalRuns)}
        />
        <SummaryCard
          label="Overall Pass Rate"
          value={
            metrics?.summary
              ? formatPercent(metrics.summary.passRate)
              : '—'
          }
        />
        <SummaryCard
          label="Active Baselines"
          value={String(activeBaselinesCount)}
        />
        <SummaryCard
          label="Open Regressions"
          value={String(openRegressionsCount)}
          alert={openRegressionsCount > 0}
        />
      </div>

      {/* Pass rates by agent */}
      {metrics && metrics.byAgent.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-3 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Pass Rates by Agent
          </h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <th className="pb-2 text-left font-medium text-gray-500 dark:text-gray-400">
                  Agent
                </th>
                <th className="pb-2 text-right font-medium text-gray-500 dark:text-gray-400">
                  Pass Rate
                </th>
                <th className="pb-2 text-right font-medium text-gray-500 dark:text-gray-400">
                  Pass
                </th>
                <th className="pb-2 text-right font-medium text-gray-500 dark:text-gray-400">
                  Fail
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {metrics.byAgent.map((a) => (
                <tr key={a.agent}>
                  <td className="py-2 font-medium text-gray-800 dark:text-gray-200">
                    {a.agent}
                  </td>
                  <td className="py-2 text-right">
                    <span className="font-mono text-gray-700 dark:text-gray-300">
                      {formatPercent(a.passRate)}
                    </span>
                  </td>
                  <td className="py-2 text-right text-green-600 dark:text-green-400">
                    {a.passCount}
                  </td>
                  <td className="py-2 text-right text-red-600 dark:text-red-400">
                    {a.failCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recent runs */}
      <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <div className="border-b border-gray-200 px-5 py-3 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            Recent Runs
          </h2>
        </div>
        {runs.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
            No runs yet. Click "New Run" to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800/50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Type
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Scenarios
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Pass Rate
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Duration
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {runs.map((run) => {
                  const passRate =
                    run.totalScenarios > 0
                      ? run.successfulExecutions / run.totalScenarios
                      : 0
                  return (
                    <tr
                      key={run.id}
                      onClick={() => navigate(`/runs/${run.id}`)}
                      className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    >
                      <td className="px-4 py-2.5">
                        <StatusBadge status={run.status} />
                      </td>
                      <td className="px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300">
                        {run.live ? 'Live' : 'Mocked'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-sm text-gray-700 dark:text-gray-300">
                        {run.totalScenarios}
                      </td>
                      <td className="px-4 py-2.5 text-right text-sm font-mono text-gray-700 dark:text-gray-300">
                        {run.totalScenarios > 0
                          ? formatPercent(passRate)
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-sm text-gray-500 dark:text-gray-400">
                        {run.totalDurationMs > 0
                          ? formatDuration(run.totalDurationMs)
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-sm text-gray-500 dark:text-gray-400">
                        {formatRelativeTime(run.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <NewRunModal
        open={showNewRun}
        onClose={() => setShowNewRun(false)}
        onSubmit={handleCreateRun}
      />
    </div>
  )
}

// ── Summary card ─────────────────────────────────────────────────────

function SummaryCard({
  label,
  value,
  alert = false,
}: {
  label: string
  value: string
  alert?: boolean
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-bold ${
          alert
            ? 'text-red-600 dark:text-red-400'
            : 'text-gray-900 dark:text-gray-100'
        }`}
      >
        {value}
      </p>
    </div>
  )
}
