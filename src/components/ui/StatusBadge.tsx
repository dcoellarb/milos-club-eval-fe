const STATUS_COLORS: Record<string, string> = {
  PASS: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  FAIL: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  ERROR: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  PENDING: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
  RUNNING: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  CANCELLED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  SKIPPED: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  NOT_APPLICABLE: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  INCONCLUSIVE: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  // Regression candidate statuses
  open: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  confirmed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  rejected: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  exported: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
}

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const colors =
    STATUS_COLORS[status] ??
    'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors} ${className}`}
    >
      {status}
    </span>
  )
}
