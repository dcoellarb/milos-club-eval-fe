import { JsonViewer } from '@/components/ui/JsonViewer'

interface ChatMessageProps {
  question: string | null
  answer: string | null
  data: Record<string, unknown> | null
  task: Record<string, unknown> | null
  tokenTotals?: { inputTokens: number; outputTokens: number }
  onEvaluate?: () => void
}

export function ChatMessage({
  question,
  answer,
  data,
  task,
  tokenTotals,
  onEvaluate,
}: ChatMessageProps) {
  return (
    <div className="space-y-3">
      {/* User message — right aligned */}
      {question && (
        <div className="flex justify-end">
          <div className="max-w-[75%] rounded-xl rounded-br-sm bg-gray-200 px-4 py-2.5 text-sm text-gray-900 dark:bg-gray-600 dark:text-gray-100">
            {question}
          </div>
        </div>
      )}

      {/* Agent response — left aligned card */}
      {answer && (
        <div className="flex justify-start">
          <div className="max-w-[85%] space-y-2 rounded-xl rounded-bl-sm border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
            {/* Answer text */}
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-gray-800 dark:text-gray-200">
              {answer}
            </p>

            {/* Collapsible Data section */}
            {data && Object.keys(data).length > 0 && (
              <JsonViewer data={data} label="Data" />
            )}

            {/* Collapsible Task section */}
            {task && Object.keys(task).length > 0 && (
              <JsonViewer data={task} label="Task" />
            )}

            {/* Footer row: tokens + evaluate */}
            <div className="flex items-center justify-between pt-1">
              {tokenTotals ? (
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  Tokens: {tokenTotals.inputTokens.toLocaleString()} in /{' '}
                  {tokenTotals.outputTokens.toLocaleString()} out
                </span>
              ) : (
                <span />
              )}
              {onEvaluate && (
                <button
                  onClick={onEvaluate}
                  className="rounded-md px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
                >
                  👍 Evaluate
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
