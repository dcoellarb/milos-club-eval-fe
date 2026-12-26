const SEVERITY_COLORS: Record<string, string> = {
  low: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  critical: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
}

interface SeverityBadgeProps {
  severity: string
  className?: string
}

export function SeverityBadge({
  severity,
  className = '',
}: SeverityBadgeProps) {
  const colors =
    SEVERITY_COLORS[severity] ??
    'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors} ${className}`}
    >
      {severity}
    </span>
  )
}
