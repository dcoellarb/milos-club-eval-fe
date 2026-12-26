import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  getRegressionCandidate,
  updateRegressionCandidate,
  exportRegressionYaml,
} from '@/services/evalApi'
import type { EvalRegressionCandidate } from '@/types/eval'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { useToast } from '@/hooks/useToast'
import { formatDateTime, truncateId } from '@/utils/format'

const ALL_STATUSES = [
  'open',
  'confirmed',
  'rejected',
  'exported',
  'resolved',
] as const

export function RegressionDetail() {
  const { candidateId } = useParams<{ candidateId: string }>()
  const { toast } = useToast()

  const [candidate, setCandidate] = useState<EvalRegressionCandidate | null>(
    null,
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Status update form
  const [newStatus, setNewStatus] = useState('')
  const [resolution, setResolution] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)

  // Export
  const [isExporting, setIsExporting] = useState(false)
  const [yamlContent, setYamlContent] = useState<string | null>(null)
  const [yamlCopied, setYamlCopied] = useState(false)

  // Fetch candidate data
  useEffect(() => {
    if (!candidateId) return
    let cancelled = false

    async function fetchData() {
      setLoading(true)
      setError('')
      try {
        const data = await getRegressionCandidate(candidateId!)
        if (!cancelled) {
          setCandidate(data)
          setNewStatus(data.status)
          setResolution(data.resolution ?? '')
          if (data.exportedYaml) {
            setYamlContent(data.exportedYaml)
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load regression candidate',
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
  }, [candidateId])

  // ── Status update handler ──────────────────────────────────────────
  const handleStatusUpdate = async () => {
    if (!candidateId || !candidate) return
    setIsUpdating(true)
    try {
      const body: { status: (typeof ALL_STATUSES)[number]; resolution?: string } = {
        status: newStatus as (typeof ALL_STATUSES)[number],
      }
      if (
        (newStatus === 'resolved' || newStatus === 'rejected') &&
        resolution.trim()
      ) {
        body.resolution = resolution.trim()
      }
      const updated = await updateRegressionCandidate(candidateId, body)
      setCandidate(updated)
      toast('success', `Status updated to ${updated.status}`)
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to update status',
      )
    } finally {
      setIsUpdating(false)
    }
  }

  // ── Export YAML handler ────────────────────────────────────────────
  const handleExport = async () => {
    if (!candidateId) return
    setIsExporting(true)
    try {
      const result = await exportRegressionYaml(candidateId)
      setYamlContent(result.yaml)
      // Refetch to get updated status/exportedYaml
      const updated = await getRegressionCandidate(candidateId)
      setCandidate(updated)
      setNewStatus(updated.status)
      toast('success', 'YAML exported successfully')
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to export YAML',
      )
    } finally {
      setIsExporting(false)
    }
  }

  const handleCopyYaml = async () => {
    if (!yamlContent) return
    await navigator.clipboard.writeText(yamlContent)
    setYamlCopied(true)
    setTimeout(() => setYamlCopied(false), 2000)
  }

  // ── Loading / Error states ─────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner message="Loading regression candidate…" />
      </div>
    )
  }

  if (error || !candidate) {
    return (
      <div className="space-y-4">
        <Link
          to="/regressions"
          className="text-sm text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Regressions
        </Link>
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error || 'Candidate not found'}
        </div>
      </div>
    )
  }

  const delta =
    candidate.baselineValue != null && candidate.currentValue != null
      ? candidate.currentValue - candidate.baselineValue
      : null

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Link
          to="/regressions"
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Regressions
        </Link>
        <span>→</span>
        <span className="text-gray-900 dark:text-gray-100">
          {truncateId(candidate.id)}
        </span>
      </nav>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={candidate.severity} />
            <StatusBadge status={candidate.status} />
            <StatusBadge status={candidate.agent} />
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {candidate.dimension}
            </span>
          </div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            {candidate.scenarioKey}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Created {formatDateTime(candidate.createdAt)}
            {candidate.updatedAt !== candidate.createdAt &&
              ` · Updated ${formatDateTime(candidate.updatedAt)}`}
          </p>
        </div>

        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          {isExporting && (
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-400 border-t-gray-700 dark:border-gray-500 dark:border-t-gray-200" />
          )}
          Export as YAML
        </button>
      </div>

      {/* Details card */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Details
        </h2>

        {/* Description */}
        <p className="mt-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
          {candidate.description || '—'}
        </p>

        {/* Metrics grid */}
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <span className="block text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
              Baseline Value
            </span>
            <span className="mt-1 block text-lg font-semibold text-gray-900 dark:text-gray-100">
              {candidate.baselineValue != null
                ? candidate.baselineValue.toFixed(3)
                : '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
              Current Value
            </span>
            <span className="mt-1 block text-lg font-semibold text-gray-900 dark:text-gray-100">
              {candidate.currentValue != null
                ? candidate.currentValue.toFixed(3)
                : '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
              Delta
            </span>
            <span
              className={`mt-1 block text-lg font-semibold ${
                delta != null && delta < 0
                  ? 'text-red-600 dark:text-red-400'
                  : delta != null && delta > 0
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-gray-900 dark:text-gray-100'
              }`}
            >
              {delta != null
                ? `${delta >= 0 ? '+' : ''}${delta.toFixed(3)}`
                : '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
              Scenario Key
            </span>
            <span className="mt-1 block font-mono text-sm text-gray-900 dark:text-gray-100">
              {candidate.scenarioKey}
            </span>
          </div>
        </div>

        {/* Links */}
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <div>
            <span className="font-medium text-gray-500 dark:text-gray-400">
              Run:{' '}
            </span>
            <Link
              to={`/runs/${candidate.runId}`}
              className="font-mono text-blue-600 hover:underline dark:text-blue-400"
            >
              {truncateId(candidate.runId)}
            </Link>
          </div>
          {candidate.executionId && (
            <div>
              <span className="font-medium text-gray-500 dark:text-gray-400">
                Execution:{' '}
              </span>
              <Link
                to={`/runs/${candidate.runId}/executions/${candidate.executionId}`}
                className="font-mono text-blue-600 hover:underline dark:text-blue-400"
              >
                {truncateId(candidate.executionId)}
              </Link>
            </div>
          )}
        </div>

        {/* Resolution info (if resolved/rejected) */}
        {candidate.resolution && (
          <div className="mt-4 rounded-lg bg-gray-50 p-3 dark:bg-gray-700/50">
            <span className="block text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
              Resolution
            </span>
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              {candidate.resolution}
            </p>
            {candidate.resolvedBy && (
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                By {candidate.resolvedBy}
                {candidate.resolvedAt &&
                  ` on ${formatDateTime(candidate.resolvedAt)}`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Evidence section */}
      {candidate.evidence && Object.keys(candidate.evidence).length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            Evidence
          </h2>
          <JsonViewer data={candidate.evidence} label="Evidence" />
        </div>
      )}

      {/* Status Update form */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Update Status
        </h2>
        <div className="mt-3 space-y-3">
          <div>
            <label
              htmlFor="regression-status"
              className="block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Status
            </label>
            <select
              id="regression-status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="mt-1 block w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {(newStatus === 'resolved' || newStatus === 'rejected') && (
            <div>
              <label
                htmlFor="regression-resolution"
                className="block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Resolution Notes
              </label>
              <textarea
                id="regression-resolution"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                rows={3}
                placeholder="Explain the resolution…"
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
              />
            </div>
          )}

          <button
            onClick={handleStatusUpdate}
            disabled={isUpdating || newStatus === candidate.status}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUpdating && (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {isUpdating ? 'Updating…' : 'Update Status'}
          </button>
        </div>
      </div>

      {/* YAML export display */}
      {yamlContent && (
        <div className="rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Exported YAML
            </h2>
            <button
              onClick={handleCopyYaml}
              className="rounded px-2.5 py-1 text-xs text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
            >
              {yamlCopied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-96 overflow-auto p-4 font-mono text-xs text-gray-800 dark:text-gray-200">
            {yamlContent}
          </pre>
        </div>
      )}
    </div>
  )
}
