// ── Enums (as const objects — erasableSyntaxOnly mode) ───────────────

/** AI agent types available in the platform */
export const AIAgents = {
  COACH: 'COACH',
  SESSION_PLANNER: 'SESSION_PLANNER',
  ONBOARDING_PLANNER: 'ONBOARDING_PLANNER',
  PROGRAM_SELECT: 'PROGRAM_SELECT',
  PROGRAM_CREATE: 'PROGRAM_CREATE',
} as const
export type AIAgents = (typeof AIAgents)[keyof typeof AIAgents]

/** Status of an evaluation run */
export const EvalRunStatus = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const
export type EvalRunStatus = (typeof EvalRunStatus)[keyof typeof EvalRunStatus]

/** Result status for an individual evaluator judgment */
export const EvalResultStatus = {
  PASS: 'PASS',
  FAIL: 'FAIL',
  ERROR: 'ERROR',
  SKIPPED: 'SKIPPED',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  INCONCLUSIVE: 'INCONCLUSIVE',
} as const
export type EvalResultStatus =
  (typeof EvalResultStatus)[keyof typeof EvalResultStatus]

// ── Core Models ──────────────────────────────────────────────────────

export interface EvalRun {
  id: string
  datasetId: string | null
  status: EvalRunStatus
  live: boolean
  concurrency: number
  triggerSource: string | null
  config: Record<string, unknown> | null
  totalScenarios: number
  successfulExecutions: number
  failedExecutions: number
  erroredExecutions: number
  totalInputTokens: number
  totalOutputTokens: number
  totalDurationMs: number
  metrics: Record<string, unknown> | null
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  executions?: EvalExecution[]
}

export interface EvalExecution {
  id: string
  runId: string
  scenarioId: string
  status: EvalRunStatus
  durationMs: number | null
  inputTokens: number
  outputTokens: number
  trace: Record<string, unknown> | null
  agentOutput: Record<string, unknown> | null
  error: Record<string, unknown> | null
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  results?: EvalResult[]
  humanEvaluations?: EvalHumanEvaluation[]
  scenario?: {
    id: string
    scenarioKey: string
    name: string
    agent: string
    category: string
  }
}

export interface EvalResult {
  id: string
  executionId: string
  evaluatorName: string
  dimension: string
  status: EvalResultStatus
  score: number | null
  explanation: string | null
  evidence: Record<string, unknown> | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

export interface EvalHumanEvaluation {
  id: string
  executionId: string
  evaluatorId: string
  dimension: string
  status: EvalResultStatus
  score: number | null
  notes: string | null
  feedback: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface EvalBaseline {
  id: string
  agent: AIAgents
  dimension: string
  metric: string
  threshold: number
  runId: string | null
  approvedBy: string | null
  approvedAt: string | null
  active: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface EvalRegressionCandidate {
  id: string
  runId: string
  executionId: string | null
  dimension: string
  agent: AIAgents
  scenarioKey: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: 'open' | 'confirmed' | 'rejected' | 'exported' | 'resolved'
  baselineValue: number | null
  currentValue: number | null
  evidence: Record<string, unknown> | null
  resolution: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  exportedYaml: string | null
  createdAt: string
  updatedAt: string
}

export interface EvalScenario {
  id: string
  scenarioKey: string
  name: string
  description: string
  agent: AIAgents
  category: string
  additionalCategories: string[]
  language: string
  riskLevel: string
  difficulty: string
  source: string
  heldOut: boolean
  requiresLiveLLM: boolean
  version: number
  scenarioData: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

// ── API Response Types ───────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T
}

export interface RunProgress {
  runId: string
  status: EvalRunStatus
  total: number
  completed: number
  failed: number
  errored: number
  percentComplete: number
}

export interface AggregatedMetrics {
  summary: {
    passRate: number
    passCount: number
    failCount: number
  }
  byDimension: Array<{
    dimension: string
    passRate: number
    meanScore: number
  }>
  byAgent: Array<{
    agent: string
    passRate: number
    passCount: number
    failCount: number
  }>
}

export interface UatSession {
  sessionId: string
  agent: AIAgents
  title: string | null
  mode: 'exploratory' | 'scenario'
}

export interface UatPromptResponse {
  answer: string
  sessionId: string
  summary: string
  data: Record<string, unknown> | null
  task: Record<string, unknown> | null
  tokenTotals: {
    inputTokens: number
    outputTokens: number
  }
}

export interface UatSessionHistory {
  sessionId: string
  agent: string
  title: string | null
  summary: string | null
  items: Array<{
    id: string
    question: string | null
    answer: string | null
    data: Record<string, unknown> | null
    timestamp: string
  }>
}

export interface Rubric {
  id: string
  name: string
  dimensions: number
  type: string
  threshold: number | null
}

export interface TesterSummary {
  evaluatorId: string
  evaluationCount: number
  lastActive: string | null
}

// ── Request Types ────────────────────────────────────────────────────

export interface CreateRunRequest {
  datasetId?: string
  live?: boolean
  concurrency?: number
  triggerSource?: string
  config?: {
    agents?: AIAgents[]
    categories?: string[]
    maxScenarios?: number
    timeoutMs?: number
  }
}

export interface CreateBaselineRequest {
  agent: AIAgents
  dimension: string
  metric: string
  threshold: number
  runId?: string
  notes?: string
}

export interface SubmitHumanEvalRequest {
  executionId: string
  evaluatorId: string
  dimension: string
  status: EvalResultStatus
  score?: number
  notes?: string
  feedback?: Record<string, unknown>
}

export interface CreateUatSessionRequest {
  agent: AIAgents
  mode?: 'exploratory' | 'scenario'
  scenarioKey?: string
  title?: string
  context?: Record<string, unknown>
}

export interface UatPromptRequest {
  question: string
  context?: Record<string, unknown>
}

export interface UpdateRegressionRequest {
  status: 'open' | 'confirmed' | 'rejected' | 'exported' | 'resolved'
  resolution?: string
}

// ── Paginated list response shapes (from actual API) ─────────────────

export interface PaginatedRuns {
  runs: EvalRun[]
  total: number
  limit: number
  offset: number
}

export interface PaginatedScenarios {
  scenarios: EvalScenario[]
  total: number
  limit: number
  offset: number
}

export interface PaginatedRegressionCandidates {
  candidates: EvalRegressionCandidate[]
  total: number
  limit: number
  offset: number
}

export interface BaselinesResponse {
  baselines: EvalBaseline[]
}

export interface RubricsResponse {
  rubrics: Rubric[]
  overrides: EvalBaseline[]
}

export interface TestersResponse {
  testers: TesterSummary[]
}

export interface ScenariosExportResponse {
  scenarios: Array<
    Pick<EvalScenario, 'id' | 'scenarioKey' | 'name' | 'agent'> & {
      scenarioData: Record<string, unknown>
    }
  >
  total: number
}
