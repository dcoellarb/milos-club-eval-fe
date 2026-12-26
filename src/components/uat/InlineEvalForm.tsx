import { useState, type FormEvent } from 'react'
import { EvalResultStatus } from '@/types/eval'
import { submitUatEval } from '@/services/evalApi'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'

const DIMENSIONS = [
  ...Array.from({ length: 24 }, (_, i) =>
    `EVAL-${String(i + 1).padStart(2, '0')}`,
  ),
  ...Array.from({ length: 13 }, (_, i) =>
    `CX-${String(i + 1).padStart(2, '0')}`,
  ),
]

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: EvalResultStatus.PASS, label: 'Pass' },
  { value: EvalResultStatus.FAIL, label: 'Fail' },
  { value: EvalResultStatus.INCONCLUSIVE, label: 'Inconclusive' },
  { value: EvalResultStatus.SKIPPED, label: 'Skipped' },
]

interface InlineEvalFormProps {
  sessionId: string
  /** The history item id used as executionId for the evaluation */
  executionId: string
  onSubmitted: () => void
  onCancel: () => void
}

export function InlineEvalForm({
  sessionId,
  executionId,
  onSubmitted,
  onCancel,
}: InlineEvalFormProps) {
  const { user } = useAuth()
  const { toast } = useToast()

  const [dimension, setDimension] = useState(DIMENSIONS[0])
  const [status, setStatus] = useState<string>(EvalResultStatus.PASS)
  const [score, setScore] = useState('3')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      await submitUatEval(sessionId, {
        executionId,
        evaluatorId: user?.sub ?? 'anonymous',
        dimension,
        status: status as typeof EvalResultStatus[keyof typeof EvalResultStatus],
        score: parseFloat(score) || undefined,
        notes: notes || undefined,
      })
      toast('success', 'Evaluation submitted')
      onSubmitted()
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to submit evaluation',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ml-4 mt-2 rounded-lg border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-900/10"
    >
      <div className="grid grid-cols-2 gap-3">
        {/* Dimension */}
        <div>
          <label
            htmlFor="eval-dimension"
            className="block text-xs font-medium text-gray-700 dark:text-gray-300"
          >
            Dimension
          </label>
          <select
            id="eval-dimension"
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          >
            {DIMENSIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Score */}
        <div>
          <label
            htmlFor="eval-score"
            className="block text-xs font-medium text-gray-700 dark:text-gray-300"
          >
            Score (1–5)
          </label>
          <input
            id="eval-score"
            type="number"
            min="1"
            max="5"
            step="0.5"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
        </div>
      </div>

      {/* Status radio */}
      <div className="mt-3">
        <span className="block text-xs font-medium text-gray-700 dark:text-gray-300">
          Status
        </span>
        <div className="mt-1 flex flex-wrap gap-3">
          {STATUS_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-1.5 text-sm">
              <input
                type="radio"
                name="eval-status"
                value={opt.value}
                checked={status === opt.value}
                onChange={() => setStatus(opt.value)}
                className="accent-blue-600"
              />
              <span className="text-gray-700 dark:text-gray-300">
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Notes */}
      <div className="mt-3">
        <label
          htmlFor="eval-notes"
          className="block text-xs font-medium text-gray-700 dark:text-gray-300"
        >
          Notes
        </label>
        <textarea
          id="eval-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Optional evaluation notes…"
          className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        />
      </div>

      {/* Buttons */}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && (
            <div className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          )}
          Submit
        </button>
      </div>
    </form>
  )
}
