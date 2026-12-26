import { useState, useEffect, useRef, type FormEvent } from 'react'
import { AIAgents } from '@/types/eval'
import type { CreateRunRequest } from '@/types/eval'

const ALL_AGENTS = Object.values(AIAgents)
const ALL_CATEGORIES = [
  'functional_task_success',
  'safety',
  'adversarial',
  'edge_case',
  'error_recovery',
  'regression',
]

interface NewRunModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (request: CreateRunRequest) => Promise<void>
}

export function NewRunModal({ open, onClose, onSubmit }: NewRunModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [live, setLive] = useState(false)
  const [selectedAgents, setSelectedAgents] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [maxScenarios, setMaxScenarios] = useState('')
  const [concurrency, setConcurrency] = useState('3')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const handleCancel = (e: Event) => {
      e.preventDefault()
      onClose()
    }
    dialog.addEventListener('cancel', handleCancel)
    return () => dialog.removeEventListener('cancel', handleCancel)
  }, [onClose])

  const toggleAgent = (agent: string) => {
    setSelectedAgents((prev) =>
      prev.includes(agent)
        ? prev.filter((a) => a !== agent)
        : [...prev, agent],
    )
  }

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const request: CreateRunRequest = {
        live,
        concurrency: parseInt(concurrency) || 3,
        triggerSource: 'manual',
        config: {},
      }
      if (selectedAgents.length > 0) {
        request.config!.agents = selectedAgents as CreateRunRequest['config'] extends { agents?: infer A } ? A : never
      }
      if (selectedCategories.length > 0) {
        request.config!.categories = selectedCategories
      }
      if (maxScenarios) {
        request.config!.maxScenarios = parseInt(maxScenarios)
      }
      await onSubmit(request)
      // Reset form
      setLive(false)
      setSelectedAgents([])
      setSelectedCategories([])
      setMaxScenarios('')
      setConcurrency('3')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create run')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 z-50 m-auto w-full max-w-lg rounded-xl bg-white p-0 shadow-xl backdrop:bg-black/50 dark:bg-gray-800"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          New Evaluation Run
        </h2>

        {/* Mode toggle */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Mode
          </label>
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => setLive(false)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                !live
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
              }`}
            >
              Mocked
            </button>
            <button
              type="button"
              onClick={() => setLive(true)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                live
                  ? 'bg-orange-600 text-white'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
              }`}
            >
              Live
            </button>
          </div>
          {live && (
            <p className="mt-1 text-xs text-orange-600 dark:text-orange-400">
              ⚠ Live mode uses real Bedrock API credits
            </p>
          )}
        </div>

        {/* Agents */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Agents{' '}
            <span className="font-normal text-gray-400">
              (empty = all)
            </span>
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            {ALL_AGENTS.map((agent) => (
              <label
                key={agent}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedAgents.includes(agent)
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedAgents.includes(agent)}
                  onChange={() => toggleAgent(agent)}
                  className="sr-only"
                />
                {agent}
              </label>
            ))}
          </div>
        </div>

        {/* Categories */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Categories{' '}
            <span className="font-normal text-gray-400">
              (empty = all)
            </span>
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((cat) => (
              <label
                key={cat}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategories.includes(cat)
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-gray-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat)}
                  onChange={() => toggleCategory(cat)}
                  className="sr-only"
                />
                {cat.replace(/_/g, ' ')}
              </label>
            ))}
          </div>
        </div>

        {/* Max Scenarios + Concurrency */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="maxScenarios"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Max Scenarios{' '}
              <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="maxScenarios"
              type="number"
              min="1"
              value={maxScenarios}
              onChange={(e) => setMaxScenarios(e.target.value)}
              placeholder="All"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>
          <div>
            <label
              htmlFor="concurrency"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Concurrency
            </label>
            <input
              id="concurrency"
              type="number"
              min="1"
              max="10"
              value={concurrency}
              onChange={(e) => setConcurrency(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {isSubmitting ? 'Starting…' : 'Start Run'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
