import { useState, useEffect, type FormEvent } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getExecution, submitHumanEval } from '@/services/evalApi'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { formatDuration, formatDateTime } from '@/utils/format'
import type { EvalExecution, EvalHumanEvaluation } from '@/types/eval'
import { EvalResultStatus } from '@/types/eval'

// Dimension options for the human eval form
const EVAL_DIMENSIONS = [
  ...Array.from({ length: 24 }, (_, i) =>
    `EVAL-${String(i + 1).padStart(2, '0')}`,
  ),
  ...Array.from({ length: 13 }, (_, i) =>
    `CX-${String(i + 1).padStart(2, '0')}`,
  ),
]

const EVAL_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: EvalResultStatus.PASS, label: 'Pass' },
  { value: EvalResultStatus.FAIL, label: 'Fail' },
  { value: EvalResultStatus.INCONCLUSIVE, label: 'Inconclusive' },
  { value: EvalResultStatus.SKIPPED, label: 'Skipped' },
]

export function ExecutionDetail() {
  const { runId, executionId } = useParams()
  const { user } = useAuth()
  const { toast } = useToast()

  const [execution, setExecution] = useState<EvalExecution | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Expandable result rows
  const [expandedResultId, setExpandedResultId] = useState<string | null>(
    null,
  )

  // Human eval form state
  const [evalDimension, setEvalDimension] = useState(EVAL_DIMENSIONS[0])
  const [evalStatus, setEvalStatus] = useState(EvalResultStatus.PASS)
  const [evalScore, setEvalScore] = useState('3')
  const [evalNotes, setEvalNotes] = useState('')
  const [evalSubmitting, setEvalSubmitting] = useState(false)

  // Local list of human evaluations (augmented after submit)
  const [humanEvals, setHumanEvals] = useState<EvalHumanEvaluation[]>([])

  useEffect(() => {
    if (!runId || !executionId) return
    let cancelled = false

    const fetchData = async () => {
      try {
        const data = await getExecution(runId, executionId)
        if (cancelled) return
        setExecution(data)
        setHumanEvals(data.humanEvaluations ?? [])
        setError('')
      } catch (err) {
        if (cancelled) return
        setError(
          err instanceof Error ? err.message : 'Failed to load execution',
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchData()
    return () => {
      cancelled = true
    }
  }, [runId, executionId])

  const handleEvalSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!executionId || !user) return
    setEvalSubmitting(true)

    try {
      const result = await submitHumanEval({
        executionId,
        evaluatorId: user.sub,
        dimension: evalDimension,
        status: evalStatus,
        score: parseFloat(evalScore),
        notes: evalNotes || undefined,
      })
      setHumanEvals((prev) => [...prev, result])
      setEvalNotes('')
      setEvalScore('3')
      toast('success', 'Human evaluation submitted')
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setEvalSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner message="Loading execution…" />
      </div>
    )
  }

  if (error || !execution) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
        {error || 'Execution not found'}
      </div>
    )
  }

  const results = execution.results ?? []

  return (
    <div className="space-y-6">
      {/* ── Header / breadcrumb ─────────────────────────────────────── */}
      <div>
        <nav className="mb-2 text-sm text-gray-500 dark:text-gray-400">
          <Link
            to="/runs"
            className="hover:text-gray-700 dark:hover:text-gray-200"
          >
            Runs
          </Link>
          <span className="mx-1.5">›</span>
          <Link
            to={`/runs/${runId}`}
            className="hover:text-gray-700 dark:hover:text-gray-200"
          >
            Run {runId?.slice(0, 8)}…
          </Link>
          <span className="mx-1.5">›</span>
          <span className="text-gray-700 dark:text-gray-200">
            Execution {executionId?.slice(0, 8)}…
          </span>
        </nav>

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Execution Detail
          </h1>
          <StatusBadge status={execution.status} />
        </div>

        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
          {execution.scenario && (
            <>
              <span>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Scenario:
                </span>{' '}
                {execution.scenario.name} ({execution.scenario.scenarioKey})
              </span>
              <span>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Agent:
                </span>{' '}
                {execution.scenario.agent}
              </span>
            </>
          )}
          {execution.durationMs != null && (
            <span>
              <span className="font-medium text-gray-700 dark:text-gray-300">
                Duration:
              </span>{' '}
              {formatDuration(execution.durationMs)}
            </span>
          )}
          <span>
            <span className="font-medium text-gray-700 dark:text-gray-300">
              Tokens:
            </span>{' '}
            {execution.inputTokens.toLocaleString()} in /{' '}
            {execution.outputTokens.toLocaleString()} out
          </span>
        </div>
      </div>

      {/* ── Error details ───────────────────────────────────────────── */}
      {execution.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/30">
          <h3 className="text-sm font-semibold text-red-800 dark:text-red-200">
            Error
          </h3>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs text-red-700 dark:text-red-300">
            {JSON.stringify(execution.error, null, 2)}
          </pre>
        </div>
      )}

      {/* ── Evaluator results ───────────────────────────────────────── */}
      {results.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-gray-100">
            Evaluator Results
          </h2>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Evaluator
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Dimension
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Score
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Explanation
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                {results.map((r) => (
                  <ResultRow
                    key={r.id}
                    result={r}
                    expanded={expandedResultId === r.id}
                    onToggle={() =>
                      setExpandedResultId(
                        expandedResultId === r.id ? null : r.id,
                      )
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ── Agent output ────────────────────────────────────────────── */}
      {execution.agentOutput && (
        <JsonViewer data={execution.agentOutput} label="Agent Output" />
      )}

      {/* ── Execution trace ─────────────────────────────────────────── */}
      {execution.trace && (
        <JsonViewer data={execution.trace} label="Execution Trace" />
      )}

      {/* ── Human evaluation form ───────────────────────────────────── */}
      <section className="rounded-lg border border-gray-200 p-5 dark:border-gray-700">
        <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-gray-100">
          Submit Human Evaluation
        </h2>
        <form onSubmit={handleEvalSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Dimension */}
            <div>
              <label
                htmlFor="eval-dimension"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Dimension
              </label>
              <select
                id="eval-dimension"
                value={evalDimension}
                onChange={(e) => setEvalDimension(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              >
                {EVAL_DIMENSIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Status
              </span>
              <div className="mt-2 flex flex-wrap gap-3">
                {EVAL_STATUS_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300"
                  >
                    <input
                      type="radio"
                      name="eval-status"
                      value={opt.value}
                      checked={evalStatus === opt.value}
                      onChange={() =>
                        setEvalStatus(opt.value as typeof evalStatus)
                      }
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Score */}
            <div>
              <label
                htmlFor="eval-score"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Score (1–5)
              </label>
              <input
                id="eval-score"
                type="number"
                min="1"
                max="5"
                step="0.5"
                value={evalScore}
                onChange={(e) => setEvalScore(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="eval-notes"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Notes
            </label>
            <textarea
              id="eval-notes"
              rows={3}
              value={evalNotes}
              onChange={(e) => setEvalNotes(e.target.value)}
              placeholder="Optional evaluation notes…"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-500"
            />
          </div>

          <button
            type="submit"
            disabled={evalSubmitting}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {evalSubmitting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {evalSubmitting ? 'Submitting…' : 'Submit Evaluation'}
          </button>
        </form>
      </section>

      {/* ── Existing human evaluations ──────────────────────────────── */}
      {humanEvals.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-gray-100">
            Human Evaluations
          </h2>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Evaluator
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Dimension
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Score
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Notes
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-400">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                {humanEvals.map((he) => (
                  <tr key={he.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-mono text-gray-700 dark:text-gray-300">
                      {he.evaluatorId.slice(0, 8)}…
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                      {he.dimension}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <StatusBadge status={he.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                      {he.score != null ? he.score.toFixed(1) : '—'}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {he.notes || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {formatDateTime(he.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

// ── Expandable evaluator result row ──────────────────────────────────

function ResultRow({
  result,
  expanded,
  onToggle,
}: {
  result: EvalExecution['results'] extends (infer R)[] | undefined
    ? NonNullable<R>
    : never
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
      >
        <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
          {result.evaluatorName}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
          {result.dimension}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-sm">
          <StatusBadge status={result.status} />
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
          {result.score != null ? result.score.toFixed(2) : '—'}
        </td>
        <td className="max-w-md truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
          <span className="mr-1 text-gray-400">{expanded ? '▾' : '▸'}</span>
          {result.explanation || '—'}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td
            colSpan={5}
            className="border-t border-gray-100 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-800/50"
          >
            {result.explanation && (
              <div className="mb-3">
                <span className="text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  Full explanation
                </span>
                <p className="mt-1 text-sm whitespace-pre-wrap text-gray-700 dark:text-gray-300">
                  {result.explanation}
                </p>
              </div>
            )}
            {result.evidence && (
              <div>
                <span className="text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  Evidence
                </span>
                <pre className="mt-1 max-h-60 overflow-auto rounded-md bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-200">
                  {JSON.stringify(result.evidence, null, 2)}
                </pre>
              </div>
            )}
            {result.metadata && (
              <div className="mt-3">
                <span className="text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  Metadata
                </span>
                <pre className="mt-1 max-h-40 overflow-auto rounded-md bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-200">
                  {JSON.stringify(result.metadata, null, 2)}
                </pre>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  )
}
