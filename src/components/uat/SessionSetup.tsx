import { useState, type FormEvent } from 'react'
import { AIAgents } from '@/types/eval'
import type { UatSession } from '@/types/eval'
import { createUatSession } from '@/services/evalApi'

const ALL_AGENTS = Object.values(AIAgents)

interface SessionSetupProps {
  onSessionCreated: (session: UatSession) => void
}

export function SessionSetup({ onSessionCreated }: SessionSetupProps) {
  const [agent, setAgent] = useState<string>('')
  const [mode, setMode] = useState<'exploratory' | 'scenario'>('exploratory')
  const [scenarioKey, setScenarioKey] = useState('')
  const [title, setTitle] = useState('')
  const [contextJson, setContextJson] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!agent) {
      setError('Please select an agent')
      return
    }

    setError('')
    setIsSubmitting(true)

    try {
      let context: Record<string, unknown> | undefined
      if (contextJson.trim()) {
        try {
          context = JSON.parse(contextJson)
        } catch {
          setError('Invalid JSON in Context field')
          setIsSubmitting(false)
          return
        }
      }

      const session = await createUatSession({
        agent: agent as typeof AIAgents[keyof typeof AIAgents],
        mode,
        scenarioKey: mode === 'scenario' && scenarioKey ? scenarioKey : undefined,
        title: title || undefined,
        context,
      })
      onSessionCreated(session)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
        UAT Session
      </h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Start an interactive testing session with an AI agent.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Agent */}
        <div>
          <label
            htmlFor="uat-agent"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Agent <span className="text-red-500">*</span>
          </label>
          <select
            id="uat-agent"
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

        {/* Mode */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Mode
          </label>
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => setMode('exploratory')}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                mode === 'exploratory'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
              }`}
            >
              Exploratory
            </button>
            <button
              type="button"
              onClick={() => setMode('scenario')}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                mode === 'scenario'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
              }`}
            >
              Scenario
            </button>
          </div>
        </div>

        {/* Scenario Key (only if mode=scenario) */}
        {mode === 'scenario' && (
          <div>
            <label
              htmlFor="uat-scenario-key"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Scenario Key
            </label>
            <input
              id="uat-scenario-key"
              type="text"
              value={scenarioKey}
              onChange={(e) => setScenarioKey(e.target.value)}
              placeholder="e.g. onb-01-greeting-en"
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
            />
          </div>
        )}

        {/* Title */}
        <div>
          <label
            htmlFor="uat-title"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Title{' '}
            <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input
            id="uat-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Testing onboarding greeting flow"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
        </div>

        {/* Context JSON */}
        <div>
          <label
            htmlFor="uat-context"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Context JSON{' '}
            <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <textarea
            id="uat-context"
            value={contextJson}
            onChange={(e) => setContextJson(e.target.value)}
            placeholder='{ "petId": "some-pet-id" }'
            rows={3}
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting && (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          )}
          {isSubmitting ? 'Starting session…' : 'Start Session'}
        </button>
      </form>
    </div>
  )
}
