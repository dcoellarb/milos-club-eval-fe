import { useState, useEffect, useRef, type FormEvent } from 'react'
import { AIAgents } from '@/types/eval'
import type { EvalBaseline } from '@/types/eval'
import { createBaseline } from '@/services/evalApi'
import { useToast } from '@/hooks/useToast'

const ALL_AGENTS = Object.values(AIAgents)
const METRICS = ['pass_rate', 'mean_score']

interface CreateBaselineModalProps {
  open: boolean
  onClose: () => void
  onCreated: (baseline: EvalBaseline) => void
}

export function CreateBaselineModal({
  open,
  onClose,
  onCreated,
}: CreateBaselineModalProps) {
  const { toast } = useToast()
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [agent, setAgent] = useState<string>('')
  const [dimension, setDimension] = useState('')
  const [metric, setMetric] = useState(METRICS[0])
  const [threshold, setThreshold] = useState('')
  const [runId, setRunId] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync dialog with open prop
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const resetForm = () => {
    setAgent('')
    setDimension('')
    setMetric(METRICS[0])
    setThreshold('')
    setRunId('')
    setNotes('')
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!agent || !dimension || !threshold) return

    setIsSubmitting(true)
    try {
      const baseline = await createBaseline({
        agent: agent as typeof AIAgents[keyof typeof AIAgents],
        dimension,
        metric,
        threshold: parseFloat(threshold),
        runId: runId || undefined,
        notes: notes || undefined,
      })
      toast('success', 'Baseline created successfully')
      resetForm()
      onCreated(baseline)
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to create baseline',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      className="w-full max-w-lg rounded-xl border border-gray-200 bg-white p-0 shadow-xl backdrop:bg-black/50 dark:border-gray-700 dark:bg-gray-800"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Create Baseline
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Define a quality threshold for a specific agent and dimension.
        </p>

        {/* Warning */}
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
          ⚠️ Creating a baseline will deactivate the current active baseline for
          this agent/dimension/metric combination.
        </div>

        <div className="mt-4 space-y-4">
          {/* Agent */}
          <div>
            <label
              htmlFor="bl-agent"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Agent <span className="text-red-500">*</span>
            </label>
            <select
              id="bl-agent"
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
              required
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            >
              <option value="">Select an agent…</option>
              {ALL_AGENTS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          {/* Dimension */}
          <div>
            <label
              htmlFor="bl-dimension"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Dimension <span className="text-red-500">*</span>
            </label>
            <input
              id="bl-dimension"
              type="text"
              value={dimension}
              onChange={(e) => setDimension(e.target.value)}
              required
              placeholder="e.g. EVAL-01"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>

          {/* Metric */}
          <div>
            <label
              htmlFor="bl-metric"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Metric
            </label>
            <select
              id="bl-metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            >
              {METRICS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Threshold */}
          <div>
            <label
              htmlFor="bl-threshold"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Threshold <span className="text-red-500">*</span>
            </label>
            <input
              id="bl-threshold"
              type="number"
              min="0"
              max="1"
              step="0.01"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              required
              placeholder="e.g. 0.85"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>

          {/* Run ID (optional) */}
          <div>
            <label
              htmlFor="bl-runid"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Run ID{' '}
              <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="bl-runid"
              type="text"
              value={runId}
              onChange={(e) => setRunId(e.target.value)}
              placeholder="Run ID to reference"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>

          {/* Notes (optional) */}
          <div>
            <label
              htmlFor="bl-notes"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Notes{' '}
              <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <textarea
              id="bl-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Why this baseline was created…"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !agent || !dimension || !threshold}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {isSubmitting ? 'Creating…' : 'Create Baseline'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
