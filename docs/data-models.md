# Eval Platform — Frontend Data Models

This document defines the TypeScript interfaces the frontend uses to interact with the Eval Platform backend API. All types are derived from the backend Prisma models and API response shapes.

**Canonical location in the frontend codebase:** `src/types/eval.ts`

---

## Table of Contents

- [Conventions](#conventions)
- [Enums](#enums)
- [Core Models](#core-models)
  - [EvalRun](#evalrun)
  - [EvalExecution](#evalexecution)
  - [EvalResult](#evalresult)
  - [EvalHumanEvaluation](#evalhumanevaluation)
  - [EvalBaseline](#evalbaseline)
  - [EvalRegressionCandidate](#evalregressioncandidate)
  - [EvalScenario](#evalscenario)
- [API Response Types](#api-response-types)
  - [ApiResponse wrapper](#apiresponse-wrapper)
  - [RunProgress](#runprogress)
  - [AggregatedMetrics](#aggregatedmetrics)
  - [UatSession](#uatsession)
  - [UatPromptResponse](#uatpromptresponse)
  - [UatSessionHistory](#uatsessionhistory)
  - [Rubric](#rubric)
  - [TesterSummary](#testersummary)
- [Request Types](#request-types)
  - [CreateRunRequest](#createrunrequest)
  - [CreateBaselineRequest](#createbaselinerequest)
  - [SubmitHumanEvalRequest](#submithumanevalrequest)
  - [CreateUatSessionRequest](#createuatsessionrequest)
  - [UatPromptRequest](#uatpromptrequest)
  - [UpdateRegressionRequest](#updateregressionrequest)

---

## Conventions

### Date serialization

All date/datetime fields are serialized as **ISO 8601 strings** from the API (e.g. `"2026-12-07T14:30:00.000Z"`). The backend stores these as `DateTime` in Prisma/PostgreSQL and serializes them via `JSON.stringify()`, which produces ISO 8601 format. The frontend should parse these with `new Date(isoString)` or a date library as needed.

Fields that end in `At` (e.g. `createdAt`, `startedAt`, `completedAt`) are always ISO 8601 strings when present.

### API response wrapper

All API responses are wrapped in a standard envelope:

```typescript
{ data: T }
```

For example, `GET /runs` returns `{ data: EvalRun[] }` and `GET /runs/:id` returns `{ data: EvalRun }`. Always unwrap the `data` field before using the payload.

### Nullable fields

Fields typed as `T | null` can be `null` in the JSON response. This happens when:

- The field is optional in the database schema (Prisma `?` modifier)
- The field has not been populated yet (e.g. `startedAt` is `null` before a run starts, `completedAt` is `null` before it finishes)
- The field is a JSON column with no value set (e.g. `config`, `metrics`, `trace`)

The backend sends explicit `null` values in JSON rather than omitting the key, so you can rely on the key being present in the response object.

### JSON object fields

Fields typed as `Record<string, unknown>` correspond to Prisma `Json` columns. These are free-form JSON objects whose internal shape varies by context. When working with these fields, type-narrow or validate at the usage site.

---

## Enums

```typescript
/** AI agent types available in the platform */
enum AIAgents {
  /** The coaching/conversation agent */
  COACH = "COACH",
  /** Plans individual training sessions */
  SESSION_PLANNER = "SESSION_PLANNER",
  /** Handles pet onboarding flow */
  ONBOARDING_PLANNER = "ONBOARDING_PLANNER",
  /** Selects from existing training programs */
  PROGRAM_SELECT = "PROGRAM_SELECT",
  /** Creates new custom training programs */
  PROGRAM_CREATE = "PROGRAM_CREATE",
}

/** Status of an evaluation run */
enum EvalRunStatus {
  /** Run has been created but not yet started */
  PENDING = "PENDING",
  /** Run is currently executing scenarios */
  RUNNING = "RUNNING",
  /** Run finished successfully (individual scenarios may still have failures) */
  COMPLETED = "COMPLETED",
  /** Run terminated due to an unrecoverable error */
  FAILED = "FAILED",
  /** Run was manually cancelled */
  CANCELLED = "CANCELLED",
}

/** Result status for an individual evaluator judgment */
enum EvalResultStatus {
  /** The evaluator determined the output meets the criteria */
  PASS = "PASS",
  /** The evaluator determined the output does not meet the criteria */
  FAIL = "FAIL",
  /** The evaluator encountered an error and could not produce a judgment */
  ERROR = "ERROR",
  /** The evaluation was skipped (e.g. not applicable to this scenario) */
  SKIPPED = "SKIPPED",
  /** The evaluator determined this dimension does not apply */
  NOT_APPLICABLE = "NOT_APPLICABLE",
  /** The evaluator could not reach a definitive pass/fail judgment */
  INCONCLUSIVE = "INCONCLUSIVE",
}
```

---

## Core Models

### EvalRun

Represents a complete evaluation run — a batch of scenario executions with aggregated results.

```typescript
interface EvalRun {
  /** Unique identifier (UUID) */
  id: string;

  /** ID of the dataset used for this run, or null for ad-hoc runs */
  datasetId: string | null;

  /** Current status of the run */
  status: EvalRunStatus;

  /** Whether this run uses live LLM calls (true) or cached/mock responses (false) */
  live: boolean;

  /** Maximum number of scenarios to execute in parallel */
  concurrency: number;

  /** What triggered this run (e.g. "manual", "ci", "scheduled") */
  triggerSource: string | null;

  /** Run configuration — agent filters, category filters, timeouts, etc. */
  config: Record<string, unknown> | null;

  /** Total number of scenarios included in this run */
  totalScenarios: number;

  /** Number of scenarios that completed successfully */
  successfulExecutions: number;

  /** Number of scenarios that resulted in a failure judgment */
  failedExecutions: number;

  /** Number of scenarios that errored during execution */
  erroredExecutions: number;

  /** Sum of input tokens consumed across all executions */
  totalInputTokens: number;

  /** Sum of output tokens consumed across all executions */
  totalOutputTokens: number;

  /** Total wall-clock duration of the run in milliseconds */
  totalDurationMs: number;

  /** Aggregated metrics computed after run completion */
  metrics: Record<string, unknown> | null;

  /** When the run started executing (ISO 8601). Null if still pending. */
  startedAt: string | null;

  /** When the run finished (ISO 8601). Null if not yet completed. */
  completedAt: string | null;

  /** When this record was created (ISO 8601) */
  createdAt: string;

  /** When this record was last updated (ISO 8601) */
  updatedAt: string;

  /**
   * Executions belonging to this run.
   * Only included in detail endpoints (e.g. GET /runs/{runId}), not in list responses.
   */
  executions?: EvalExecution[];
}
```

### EvalExecution

Represents the execution of a single scenario within a run.

```typescript
interface EvalExecution {
  /** Unique identifier (UUID) */
  id: string;

  /** ID of the parent run */
  runId: string;

  /** ID of the scenario that was executed */
  scenarioId: string;

  /** Current status of this execution (uses the same enum as run status) */
  status: EvalRunStatus;

  /** How long this execution took in milliseconds, or null if not yet completed */
  durationMs: number | null;

  /** Number of input tokens consumed by this execution */
  inputTokens: number;

  /** Number of output tokens consumed by this execution */
  outputTokens: number;

  /**
   * Full execution trace — the sequence of agent actions, tool calls, and responses.
   * Null if tracing was not enabled or execution has not started.
   */
  trace: Record<string, unknown> | null;

  /**
   * The final output produced by the agent for this scenario.
   * Null if the execution errored before producing output.
   */
  agentOutput: Record<string, unknown> | null;

  /**
   * Error details if the execution failed or errored.
   * Null on successful executions.
   */
  error: Record<string, unknown> | null;

  /** When this execution started (ISO 8601). Null if still queued. */
  startedAt: string | null;

  /** When this execution finished (ISO 8601). Null if still running. */
  completedAt: string | null;

  /** When this record was created (ISO 8601) */
  createdAt: string;

  /** When this record was last updated (ISO 8601) */
  updatedAt: string;

  /**
   * Evaluator results for this execution.
   * Included in execution detail responses, not in list responses.
   */
  results?: EvalResult[];

  /**
   * Human evaluation submissions for this execution.
   * Included in execution detail responses, not in list responses.
   */
  humanEvaluations?: EvalHumanEvaluation[];

  /**
   * Summary of the scenario that was executed.
   * Included as a lightweight embed in execution responses to avoid
   * needing a separate lookup.
   */
  scenario?: {
    id: string;
    scenarioKey: string;
    name: string;
    agent: string;
    category: string;
  };
}
```

### EvalResult

A single evaluator's judgment on one dimension of an execution.

```typescript
interface EvalResult {
  /** Unique identifier (UUID) */
  id: string;

  /** ID of the execution this result belongs to */
  executionId: string;

  /** Name of the evaluator that produced this result (e.g. "llm-judge-safety") */
  evaluatorName: string;

  /**
   * Quality dimension being evaluated
   * (e.g. "safety", "task_completion", "response_quality")
   */
  dimension: string;

  /** Pass/fail/error status of this evaluation */
  status: EvalResultStatus;

  /**
   * Numeric score assigned by the evaluator (typically 0.0 to 1.0).
   * Null if the evaluator only produces pass/fail without a score.
   */
  score: number | null;

  /** Human-readable explanation of why this score/status was assigned */
  explanation: string | null;

  /**
   * Supporting evidence extracted by the evaluator (e.g. relevant quotes,
   * matched patterns). Structure varies by evaluator.
   */
  evidence: Record<string, unknown> | null;

  /** Additional evaluator-specific metadata */
  metadata: Record<string, unknown> | null;

  /** When this result was created (ISO 8601) */
  createdAt: string;
}
```

### EvalHumanEvaluation

A human tester's evaluation of an execution, submitted through the human eval UI.

```typescript
interface EvalHumanEvaluation {
  /** Unique identifier (UUID) */
  id: string;

  /** ID of the execution being evaluated */
  executionId: string;

  /**
   * Identifier for the human evaluator (not a user ID — a self-reported
   * evaluator name or handle used for tracking)
   */
  evaluatorId: string;

  /** Quality dimension being evaluated (matches the automated dimensions) */
  dimension: string;

  /** The human evaluator's pass/fail judgment */
  status: EvalResultStatus;

  /**
   * Numeric score assigned by the human evaluator (typically 0.0 to 1.0).
   * Null if only a pass/fail judgment was given.
   */
  score: number | null;

  /** Free-text notes from the evaluator explaining their judgment */
  notes: string | null;

  /** Structured feedback (e.g. tagged issues, improvement suggestions) */
  feedback: Record<string, unknown> | null;

  /** When this evaluation was submitted (ISO 8601) */
  createdAt: string;

  /** When this evaluation was last updated (ISO 8601) */
  updatedAt: string;
}
```

### EvalBaseline

A quality threshold for a specific agent/dimension combination. Used to detect regressions.

```typescript
interface EvalBaseline {
  /** Unique identifier (UUID) */
  id: string;

  /** Which AI agent this baseline applies to */
  agent: AIAgents;

  /** Quality dimension (e.g. "safety", "task_completion") */
  dimension: string;

  /** Metric name (e.g. "pass_rate", "mean_score") */
  metric: string;

  /** The threshold value — scores below this indicate a regression */
  threshold: number;

  /** ID of the run that established this baseline, if any */
  runId: string | null;

  /** Who approved this baseline (evaluator ID or admin name) */
  approvedBy: string | null;

  /** When this baseline was approved (ISO 8601) */
  approvedAt: string | null;

  /** Whether this baseline is currently active for regression detection */
  active: boolean;

  /** Free-text notes about why this threshold was chosen */
  notes: string | null;

  /** When this record was created (ISO 8601) */
  createdAt: string;

  /** When this record was last updated (ISO 8601) */
  updatedAt: string;
}
```

### EvalRegressionCandidate

A detected potential regression — a scenario/dimension whose score dropped below the baseline.

```typescript
interface EvalRegressionCandidate {
  /** Unique identifier (UUID) */
  id: string;

  /** ID of the run where the regression was detected */
  runId: string;

  /** ID of the specific execution that triggered the regression, if applicable */
  executionId: string | null;

  /** Quality dimension where the regression was detected */
  dimension: string;

  /** Which AI agent the regression applies to */
  agent: AIAgents;

  /** Unique key identifying the scenario (matches EvalScenario.scenarioKey) */
  scenarioKey: string;

  /** Human-readable description of what regressed */
  description: string;

  /** How severe the regression is */
  severity: "low" | "medium" | "high" | "critical";

  /**
   * Triage status:
   * - "open": newly detected, not yet reviewed
   * - "confirmed": reviewed and confirmed as a real regression
   * - "rejected": reviewed and determined to be a false positive
   * - "exported": confirmed and exported as a YAML test case
   * - "resolved": the underlying issue has been fixed
   */
  status: "open" | "confirmed" | "rejected" | "exported" | "resolved";

  /** The baseline value that was expected */
  baselineValue: number | null;

  /** The current value that triggered the regression */
  currentValue: number | null;

  /** Supporting evidence for the regression (structure varies) */
  evidence: Record<string, unknown> | null;

  /** Explanation of how the regression was resolved */
  resolution: string | null;

  /** Who resolved the regression */
  resolvedBy: string | null;

  /** When the regression was resolved (ISO 8601) */
  resolvedAt: string | null;

  /** YAML content if the regression was exported as a test case */
  exportedYaml: string | null;

  /** When this record was created (ISO 8601) */
  createdAt: string;

  /** When this record was last updated (ISO 8601) */
  updatedAt: string;
}
```

### EvalScenario

A test scenario loaded from the YAML dataset files.

```typescript
interface EvalScenario {
  /** Unique identifier (UUID) */
  id: string;

  /** Unique string key for this scenario (e.g. "onboarding-happy-path-001") */
  scenarioKey: string;

  /** Human-readable name */
  name: string;

  /** Detailed description of what this scenario tests */
  description: string;

  /** Which AI agent this scenario targets */
  agent: AIAgents;

  /** Primary category (e.g. "happy_path", "edge_case", "error_handling") */
  category: string;

  /** Additional categories this scenario belongs to */
  additionalCategories: string[];

  /** Language of the scenario inputs (e.g. "en", "es") */
  language: string;

  /** Risk level classification (e.g. "low", "medium", "high") */
  riskLevel: string;

  /** Difficulty classification (e.g. "basic", "intermediate", "advanced") */
  difficulty: string;

  /** Where this scenario came from (e.g. "manual", "generated", "uat-export") */
  source: string;

  /**
   * Whether this scenario is held out from training data.
   * Held-out scenarios are only used for final validation, not iterative development.
   */
  heldOut: boolean;

  /** Whether this scenario requires a live LLM call (cannot run with mocks) */
  requiresLiveLLM: boolean;

  /** Schema version — incremented when the scenario YAML is updated */
  version: number;

  /**
   * The full scenario data from the YAML file — includes input messages,
   * expected behaviors, evaluation criteria, and mock data.
   * Structure varies by agent type.
   */
  scenarioData: Record<string, unknown>;

  /** When this record was created (ISO 8601) */
  createdAt: string;

  /** When this record was last updated (ISO 8601) */
  updatedAt: string;
}
```

---

## API Response Types

### ApiResponse wrapper

Every endpoint returns its payload inside a `data` wrapper. Use this generic type for consistent unwrapping.

```typescript
/**
 * Standard API response envelope.
 * All eval API endpoints wrap their response payload in { data: T }.
 *
 * Usage:
 *   const response = await fetch("/api/eval/runs");
 *   const { data } = (await response.json()) as ApiResponse<EvalRun[]>;
 */
interface ApiResponse<T> {
  data: T;
}
```

### RunProgress

Returned when polling for run progress during execution.

```typescript
/** Progress snapshot for a running evaluation */
interface RunProgress {
  /** ID of the run being tracked */
  runId: string;

  /** Current run status */
  status: EvalRunStatus;

  /** Total number of scenarios in the run */
  total: number;

  /** Number of scenarios that have completed successfully */
  completed: number;

  /** Number of scenarios that have failed */
  failed: number;

  /** Number of scenarios that encountered errors */
  errored: number;

  /** Completion percentage (0 to 100) */
  percentComplete: number;
}
```

### AggregatedMetrics

Computed metrics across a run's results, returned by the metrics endpoints.

```typescript
/** Aggregated metrics for a completed run */
interface AggregatedMetrics {
  /** Overall summary across all dimensions and agents */
  summary: {
    /** Overall pass rate as a decimal (0.0 to 1.0) */
    passRate: number;
    /** Total number of passing evaluations */
    passCount: number;
    /** Total number of failing evaluations */
    failCount: number;
  };

  /** Metrics broken down by quality dimension */
  byDimension: Array<{
    /** Dimension name (e.g. "safety", "task_completion") */
    dimension: string;
    /** Pass rate for this dimension (0.0 to 1.0) */
    passRate: number;
    /** Mean score for this dimension (0.0 to 1.0) */
    meanScore: number;
  }>;

  /** Metrics broken down by AI agent */
  byAgent: Array<{
    /** Agent identifier */
    agent: string;
    /** Pass rate for this agent (0.0 to 1.0) */
    passRate: number;
    /** Number of passing evaluations for this agent */
    passCount: number;
    /** Number of failing evaluations for this agent */
    failCount: number;
  }>;
}
```

### UatSession

Returned when creating a new UAT (User Acceptance Testing) session.

```typescript
/** A UAT interactive testing session */
interface UatSession {
  /** Unique session identifier */
  sessionId: string;

  /** Which AI agent is being tested */
  agent: AIAgents;

  /** Optional title for the session */
  title: string | null;

  /**
   * Testing mode:
   * - "exploratory": free-form testing, no predefined scenario
   * - "scenario": guided testing following a specific scenario
   */
  mode: "exploratory" | "scenario";
}
```

### UatPromptResponse

Returned when sending a prompt to a UAT session.

```typescript
/** Response from sending a prompt to a UAT session */
interface UatPromptResponse {
  /** The agent's response text */
  answer: string;

  /** ID of the session this response belongs to */
  sessionId: string;

  /** Brief summary of what happened in this interaction */
  summary: string;

  /** Structured data returned by the agent (e.g. program details, pet profile) */
  data: Record<string, unknown> | null;

  /** Task/action data if the agent performed or suggested an action */
  task: Record<string, unknown> | null;

  /** Token usage for this interaction */
  tokenTotals: {
    /** Input tokens consumed */
    inputTokens: number;
    /** Output tokens consumed */
    outputTokens: number;
  };
}
```

### UatSessionHistory

Full history of a UAT session, returned by the session detail endpoint.

```typescript
/** Complete history of a UAT session */
interface UatSessionHistory {
  /** Session identifier */
  sessionId: string;

  /** Which agent was being tested */
  agent: string;

  /** Session title, if one was set */
  title: string | null;

  /** Summary of the overall session */
  summary: string | null;

  /** Ordered list of interactions in the session */
  items: Array<{
    /** Unique identifier for this interaction */
    id: string;
    /** The question/prompt sent by the tester */
    question: string | null;
    /** The agent's response */
    answer: string | null;
    /** Structured data from this interaction */
    data: Record<string, unknown> | null;
    /** When this interaction occurred (ISO 8601) */
    timestamp: string;
  }>;
}
```

### Rubric

Summary of an evaluation rubric.

```typescript
/** Evaluation rubric definition */
interface Rubric {
  /** Unique identifier */
  id: string;

  /** Rubric name (e.g. "Coach Safety Rubric") */
  name: string;

  /** Number of dimensions this rubric evaluates */
  dimensions: number;

  /** Rubric type (e.g. "automated", "human", "hybrid") */
  type: string;

  /** Default pass/fail threshold for this rubric, if any */
  threshold: number | null;
}
```

### TesterSummary

Summary of a human tester's activity.

```typescript
/** Summary of a human evaluator's contributions */
interface TesterSummary {
  /** The evaluator's identifier */
  evaluatorId: string;

  /** Total number of evaluations submitted by this evaluator */
  evaluationCount: number;

  /** When this evaluator last submitted an evaluation (ISO 8601), or null if never */
  lastActive: string | null;
}
```

---

## Request Types

### CreateRunRequest

```typescript
/** Request body for POST /runs — start a new evaluation run */
interface CreateRunRequest {
  /** Dataset ID to run against. Omit for default dataset. */
  datasetId?: string;

  /** Whether to use live LLM calls. Defaults to false (mock mode). */
  live?: boolean;

  /** Max parallel scenario executions. Defaults to server config. */
  concurrency?: number;

  /** What triggered this run (e.g. "manual", "ci"). Defaults to "manual". */
  triggerSource?: string;

  /** Optional filters and limits */
  config?: {
    /** Only run scenarios for these agents */
    agents?: AIAgents[];
    /** Only run scenarios in these categories */
    categories?: string[];
    /** Maximum number of scenarios to include */
    maxScenarios?: number;
    /** Per-scenario timeout in milliseconds */
    timeoutMs?: number;
  };
}
```

### CreateBaselineRequest

```typescript
/** Request body for POST /baselines — create a quality baseline */
interface CreateBaselineRequest {
  /** Which agent this baseline applies to */
  agent: AIAgents;

  /** Quality dimension (e.g. "safety", "task_completion") */
  dimension: string;

  /** Metric name (e.g. "pass_rate", "mean_score") */
  metric: string;

  /** Threshold value — scores below this trigger a regression */
  threshold: number;

  /** ID of the run that established this baseline */
  runId?: string;

  /** Free-text notes about this baseline */
  notes?: string;
}
```

### SubmitHumanEvalRequest

```typescript
/** Request body for POST /human-evals — submit a human evaluation */
interface SubmitHumanEvalRequest {
  /** ID of the execution being evaluated */
  executionId: string;

  /** Self-reported evaluator identifier */
  evaluatorId: string;

  /** Quality dimension being evaluated */
  dimension: string;

  /** Pass/fail judgment */
  status: EvalResultStatus;

  /** Optional numeric score (0.0 to 1.0) */
  score?: number;

  /** Optional free-text notes */
  notes?: string;

  /** Optional structured feedback */
  feedback?: Record<string, unknown>;
}
```

### CreateUatSessionRequest

```typescript
/** Request body for POST /uat/sessions — start a new UAT session */
interface CreateUatSessionRequest {
  /** Which agent to test */
  agent: AIAgents;

  /**
   * Testing mode. Defaults to "exploratory".
   * - "exploratory": free-form interaction
   * - "scenario": follow a predefined scenario
   */
  mode?: "exploratory" | "scenario";

  /** Scenario key to follow (required when mode is "scenario") */
  scenarioKey?: string;

  /** Optional session title for identification */
  title?: string;

  /** Optional initial context to seed the session */
  context?: Record<string, unknown>;
}
```

### UatPromptRequest

```typescript
/** Request body for POST /uat/sessions/{sessionId}/prompt — send a message */
interface UatPromptRequest {
  /** The tester's message/question to send to the agent */
  question: string;

  /** Optional additional context for this specific prompt */
  context?: Record<string, unknown>;
}
```

### UpdateRegressionRequest

```typescript
/** Request body for PATCH /regressions/{id} — update regression status */
interface UpdateRegressionRequest {
  /**
   * New status:
   * - "open": reopen a previously triaged regression
   * - "confirmed": confirm this is a real regression
   * - "rejected": mark as false positive
   * - "exported": mark as exported to YAML test case
   * - "resolved": mark the underlying issue as fixed
   */
  status: "open" | "confirmed" | "rejected" | "exported" | "resolved";

  /** Explanation of the resolution (recommended when status is "resolved" or "rejected") */
  resolution?: string;
}
```

---

## Frontend File Organization

Place all types in `src/types/eval.ts`. Recommended structure:

```
src/types/
  eval.ts          # All interfaces and enums from this document
  index.ts         # Re-exports: export * from './eval'
```

Import in components and services:

```typescript
import { EvalRun, EvalRunStatus, ApiResponse } from '@/types/eval';
```
