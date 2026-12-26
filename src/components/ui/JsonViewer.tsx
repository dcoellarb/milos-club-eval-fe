import { useState } from 'react'

interface JsonViewerProps {
  data: unknown
  label?: string
  defaultExpanded?: boolean
}

export function JsonViewer({
  data,
  label,
  defaultExpanded = false,
}: JsonViewerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [copied, setCopied] = useState(false)

  const jsonString = JSON.stringify(data, null, 2)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(jsonString)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-700/50"
      >
        <span>
          {expanded ? '▾' : '▸'} {label || 'JSON'}
        </span>
        {expanded && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              handleCopy()
            }}
            className="rounded px-2 py-0.5 text-xs text-gray-500 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-600"
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        )}
      </button>
      {expanded && (
        <pre className="max-h-96 overflow-auto border-t border-gray-200 bg-gray-50 p-4 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
          {jsonString}
        </pre>
      )}
    </div>
  )
}
