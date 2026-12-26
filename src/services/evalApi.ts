import { evalGet, evalPost, evalPut, evalDelete } from './api'
import type {
  EvalRun,
  EvalExecution,
  RunProgress,
  AggregatedMetrics,
  EvalBaseline,
  EvalHumanEvaluation,
  EvalRegressionCandidate,
  UatSession,
  UatPromptResponse,
  UatSessionHistory,
  PaginatedRuns,
  PaginatedScenarios,
  PaginatedRegressionCandidates,
  BaselinesResponse,
  RubricsResponse,
  TestersResponse,
  ScenariosExportResponse,
  CreateRunRequest,
  CreateBaselineRequest,
  SubmitHumanEvalRequest,
  CreateUatSessionRequest,
  UatPromptRequest,
  UpdateRegressionRequest,
} from '@/types/eval'

// ── Runs ─────────────────────────────────────────────────────────────

interface ListRunsParams {
  status?: string
  limit?: number
  offset?: number
}

export async function listRuns(
  params: ListRunsParams = {},
): Promise<PaginatedRuns> {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.limit) query.set('limit', String(params.limit))
  if (params.offset) query.set('offset', String(params.offset))
  const qs = query.toString()
  return evalGet<PaginatedRuns>(`/runs${qs ? `?${qs}` : ''}`)
}

export async function getRun(runId: string): Promise<EvalRun> {
  return evalGet<EvalRun>(`/runs/${runId}`)
}

export async function createRun(
  body: CreateRunRequest,
): Promise<{ runId: string; status: string; totalScenarios: number }> {
  return evalPost(`/runs`, body)
}

export async function cancelRun(
  runId: string,
): Promise<{ id: string; status: string; message: string }> {
  return evalDelete(`/runs/${runId}`)
}

export async function getRunProgress(runId: string): Promise<RunProgress> {
  return evalGet<RunProgress>(`/runs/${runId}/progress`)
}

export async function getExecution(
  runId: string,
  executionId: string,
): Promise<EvalExecution> {
  return evalGet<EvalExecution>(
    `/runs/${runId}/executions/${executionId}`,
  )
}

// ── Scenarios ────────────────────────────────────────────────────────

interface ListScenariosParams {
  agent?: string
  category?: string
  language?: string
  riskLevel?: string
  heldOut?: boolean
  limit?: number
  offset?: number
}

export async function listScenarios(
  params: ListScenariosParams = {},
): Promise<PaginatedScenarios> {
  const query = new URLSearchParams()
  if (params.agent) query.set('agent', params.agent)
  if (params.category) query.set('category', params.category)
  if (params.language) query.set('language', params.language)
  if (params.riskLevel) query.set('riskLevel', params.riskLevel)
  if (params.heldOut !== undefined)
    query.set('heldOut', String(params.heldOut))
  if (params.limit) query.set('limit', String(params.limit))
  if (params.offset) query.set('offset', String(params.offset))
  const qs = query.toString()
  return evalGet<PaginatedScenarios>(`/scenarios${qs ? `?${qs}` : ''}`)
}

export async function exportScenarios(
  params: ListScenariosParams = {},
): Promise<ScenariosExportResponse> {
  const query = new URLSearchParams()
  if (params.agent) query.set('agent', params.agent)
  if (params.category) query.set('category', params.category)
  if (params.language) query.set('language', params.language)
  if (params.riskLevel) query.set('riskLevel', params.riskLevel)
  if (params.heldOut !== undefined)
    query.set('heldOut', String(params.heldOut))
  const qs = query.toString()
  return evalGet<ScenariosExportResponse>(
    `/scenarios/export${qs ? `?${qs}` : ''}`,
  )
}

// ── Metrics ──────────────────────────────────────────────────────────

interface GetMetricsParams {
  runId?: string
  agent?: string
  dimension?: string
  from?: string
  to?: string
}

export async function getMetrics(
  params: GetMetricsParams = {},
): Promise<AggregatedMetrics> {
  const query = new URLSearchParams()
  if (params.runId) query.set('runId', params.runId)
  if (params.agent) query.set('agent', params.agent)
  if (params.dimension) query.set('dimension', params.dimension)
  if (params.from) query.set('from', params.from)
  if (params.to) query.set('to', params.to)
  const qs = query.toString()
  return evalGet<AggregatedMetrics>(`/metrics${qs ? `?${qs}` : ''}`)
}

// ── Baselines ────────────────────────────────────────────────────────

interface ListBaselinesParams {
  agent?: string
  dimension?: string
  active?: boolean
}

export async function listBaselines(
  params: ListBaselinesParams = {},
): Promise<BaselinesResponse> {
  const query = new URLSearchParams()
  if (params.agent) query.set('agent', params.agent)
  if (params.dimension) query.set('dimension', params.dimension)
  if (params.active !== undefined)
    query.set('active', String(params.active))
  const qs = query.toString()
  return evalGet<BaselinesResponse>(`/baselines${qs ? `?${qs}` : ''}`)
}

export async function createBaseline(
  body: CreateBaselineRequest,
): Promise<EvalBaseline> {
  return evalPost<EvalBaseline>('/baselines', body)
}

// ── Human Evaluations ────────────────────────────────────────────────

export async function submitHumanEval(
  body: SubmitHumanEvalRequest,
): Promise<EvalHumanEvaluation> {
  return evalPost<EvalHumanEvaluation>('/human-evaluations', body)
}

// ── Regression Candidates ────────────────────────────────────────────

interface ListRegressionsParams {
  status?: string
  agent?: string
  severity?: string
  runId?: string
  limit?: number
  offset?: number
}

export async function listRegressionCandidates(
  params: ListRegressionsParams = {},
): Promise<PaginatedRegressionCandidates> {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.agent) query.set('agent', params.agent)
  if (params.severity) query.set('severity', params.severity)
  if (params.runId) query.set('runId', params.runId)
  if (params.limit) query.set('limit', String(params.limit))
  if (params.offset) query.set('offset', String(params.offset))
  const qs = query.toString()
  return evalGet<PaginatedRegressionCandidates>(
    `/regression-candidates${qs ? `?${qs}` : ''}`,
  )
}

export async function getRegressionCandidate(
  candidateId: string,
): Promise<EvalRegressionCandidate> {
  return evalGet<EvalRegressionCandidate>(
    `/regression-candidates/${candidateId}`,
  )
}

export async function updateRegressionCandidate(
  candidateId: string,
  body: UpdateRegressionRequest,
): Promise<EvalRegressionCandidate> {
  return evalPut<EvalRegressionCandidate>(
    `/regression-candidates/${candidateId}`,
    body,
  )
}

export async function exportRegressionYaml(
  candidateId: string,
): Promise<{ candidateId: string; status: string; yaml: string }> {
  return evalPost(`/regression-candidates/${candidateId}/export`)
}

// ── UAT Sessions ─────────────────────────────────────────────────────

export async function createUatSession(
  body: CreateUatSessionRequest,
): Promise<UatSession> {
  return evalPost<UatSession>('/uat/sessions', body)
}

export async function sendUatPrompt(
  sessionId: string,
  body: UatPromptRequest,
): Promise<UatPromptResponse> {
  return evalPost<UatPromptResponse>(
    `/uat/sessions/${sessionId}/prompt`,
    body,
  )
}

export async function getUatHistory(
  sessionId: string,
): Promise<UatSessionHistory> {
  return evalGet<UatSessionHistory>(
    `/uat/sessions/${sessionId}/history`,
  )
}

export async function submitUatEval(
  sessionId: string,
  body: SubmitHumanEvalRequest,
): Promise<EvalHumanEvaluation> {
  return evalPost<EvalHumanEvaluation>(
    `/uat/sessions/${sessionId}/evaluate`,
    body,
  )
}

export async function resetUatSession(
  sessionId: string,
): Promise<{ sessionId: string; message: string; itemsDeleted: number }> {
  return evalPost(`/uat/sessions/${sessionId}/reset`)
}

// ── Admin ────────────────────────────────────────────────────────────

export async function listRubrics(): Promise<RubricsResponse> {
  return evalGet<RubricsResponse>('/admin/rubrics')
}

export async function updateRubric(
  rubricId: string,
  body: { threshold?: number; active?: boolean; notes?: string },
): Promise<unknown> {
  return evalPut(`/admin/rubrics/${rubricId}`, body)
}

export async function listTesters(): Promise<TestersResponse> {
  return evalGet<TestersResponse>('/admin/testers')
}

export async function registerTester(body: {
  email: string
  name?: string
  role?: string
}): Promise<{ email: string; status: string; message: string }> {
  return evalPost('/admin/testers', body)
}
