import { useState, useRef, useEffect, type FormEvent } from 'react'
import {
  sendUatPrompt,
  resetUatSession,
} from '@/services/evalApi'
import type { UatSession as UatSessionType, UatSessionHistory } from '@/types/eval'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { SessionSetup } from '@/components/uat/SessionSetup'
import { ChatMessage } from '@/components/uat/ChatMessage'
import { InlineEvalForm } from '@/components/uat/InlineEvalForm'
import { useToast } from '@/hooks/useToast'
import { truncateId } from '@/utils/format'

type HistoryItem = UatSessionHistory['items'][number] & {
  task?: Record<string, unknown> | null
  tokenTotals?: { inputTokens: number; outputTokens: number }
}

export function UatSession() {
  const { toast } = useToast()
  const chatEndRef = useRef<HTMLDivElement>(null)

  const [session, setSession] = useState<UatSessionType | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isWaiting, setIsWaiting] = useState(false)
  const [evalMessageIndex, setEvalMessageIndex] = useState<number | null>(null)
  const [showResetConfirm, setShowResetConfirm] = useState(false)

  // Scroll to bottom when history changes
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, isWaiting])

  // ── Phase 1: Session Setup ─────────────────────────────────────────
  if (!session) {
    return <SessionSetup onSessionCreated={setSession} />
  }

  // ── Send a message ─────────────────────────────────────────────────
  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    const question = inputValue.trim()
    if (!question || isWaiting) return

    setInputValue('')
    setIsWaiting(true)

    try {
      const response = await sendUatPrompt(session.sessionId, { question })
      const newItem: HistoryItem = {
        id: `${Date.now()}`,
        question,
        answer: response.answer,
        data: response.data,
        task: response.task,
        tokenTotals: response.tokenTotals,
        timestamp: new Date().toISOString(),
      }
      setHistory((prev) => [...prev, newItem])
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to send message',
      )
    } finally {
      setIsWaiting(false)
    }
  }

  // ── Reset session ──────────────────────────────────────────────────
  const handleReset = async () => {
    try {
      await resetUatSession(session.sessionId)
      setHistory([])
      setEvalMessageIndex(null)
      toast('info', 'Session reset')
    } catch (err) {
      toast(
        'error',
        err instanceof Error ? err.message : 'Failed to reset session',
      )
    } finally {
      setShowResetConfirm(false)
    }
  }

  // ── New session ────────────────────────────────────────────────────
  const handleNewSession = () => {
    setSession(null)
    setHistory([])
    setInputValue('')
    setEvalMessageIndex(null)
  }

  // ── Phase 2: Chat Interface ────────────────────────────────────────
  return (
    <div className="flex h-full flex-col">
      {/* Session header */}
      <div className="flex items-center justify-between border-b border-gray-200 pb-3 dark:border-gray-700">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-semibold text-gray-900 dark:text-gray-100">
            Agent: {session.agent}
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            Session: {truncateId(session.sessionId)}
          </span>
          {session.title && (
            <span className="text-gray-500 dark:text-gray-400">
              {session.title}
            </span>
          )}
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            {session.mode}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowResetConfirm(true)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Reset
          </button>
          <button
            onClick={handleNewSession}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            New Session
          </button>
        </div>
      </div>

      {/* Chat messages area */}
      <div className="flex-1 space-y-4 overflow-y-auto py-4">
        {history.length === 0 && !isWaiting && (
          <div className="flex h-full items-center justify-center text-sm text-gray-400 dark:text-gray-500">
            Send a message to start the conversation.
          </div>
        )}

        {history.map((item, index) => (
          <div key={item.id}>
            <ChatMessage
              question={item.question}
              answer={item.answer}
              data={item.data}
              task={item.task ?? null}
              tokenTotals={item.tokenTotals}
              onEvaluate={() =>
                setEvalMessageIndex(
                  evalMessageIndex === index ? null : index,
                )
              }
            />
            {evalMessageIndex === index && (
              <InlineEvalForm
                sessionId={session.sessionId}
                executionId={item.id}
                onSubmitted={() => setEvalMessageIndex(null)}
                onCancel={() => setEvalMessageIndex(null)}
              />
            )}
          </div>
        ))}

        {/* Waiting indicator */}
        {isWaiting && (
          <div className="flex justify-start">
            <div className="flex items-center gap-3 rounded-xl rounded-bl-sm border border-gray-200 bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 dark:border-gray-600 dark:border-t-blue-400" />
              <span className="text-sm text-gray-500 dark:text-gray-400">
                Agent is thinking… (this may take up to 90 seconds)
              </span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Message input bar */}
      <form
        onSubmit={handleSend}
        className="flex gap-2 border-t border-gray-200 pt-3 dark:border-gray-700"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isWaiting}
          placeholder="Type your message…"
          className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          autoFocus
        />
        <button
          type="submit"
          disabled={isWaiting || !inputValue.trim()}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </form>

      {/* Reset confirm dialog */}
      <ConfirmDialog
        open={showResetConfirm}
        title="Reset Session"
        message="This will delete all conversation history. The session itself will remain. Continue?"
        confirmLabel="Reset"
        variant="danger"
        onConfirm={handleReset}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  )
}
