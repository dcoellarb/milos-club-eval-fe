# Eval Platform — API Reference

All endpoints are under **`{API_BASE_URL}/api/eval/`** and require the **Eval Cognito User Pool** `IdToken` in the `Authorization` header:

```
Authorization: Bearer <IdToken>
```

Every successful response is wrapped in `{ data: T }`. Errors return `{ message: string, details?: object }`.

---

## Table of Contents

- [Runs](#runs)
- [Scenarios](#scenarios)
- [Metrics](#metrics)
- [Baselines](#baselines)
- [Human Evaluations](#human-evaluations)
- [Regression Candidates](#regression-candidates)
- [UAT Sessions](#uat-sessions)
- [Admin](#admin)

---

## Runs

### `POST /api/eval/runs` — Create & trigger an evaluation run

Starts an asynchronous eval run. The orchestrator creates the DB record, fans out scenario executions to a worker Lambda, and returns immediately.

**Request body:**
```json
{
  "datasetId": "string (optional — filter to a specific dataset)",
  "live": false,
  "concurrency": 3,
  "triggerSource": "manual",
  "config": {
    "agents": ["ONBOARDING_PLANNER", "SESSION_PLANNER"],
    "categories": ["functional_task_success"],
    "maxScenarios": 50,
    "timeoutMs": 60000
  }
}
```

All fields are optional. Defaults: `live: false`, `concurrency: 1`, no filters.

**Response `200`:**
```json
{
  "data": {
    "runId": "clxyz...",
    "status": "PENDING",
    "totalScenarios": 42,
    "message": "Eval run created. Worker invoked asynchronously."
  }
}
```

---

### `GET /api/eval/runs` — List evaluation runs

**Query parameters:**
| Param | Type | Default | Description |
|---|---|---|---|
| `status` | string | — | Filter: `PENDING`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED` |
| `limit` | number | 20 | Max results (1–100) |
| `offset` | number | 0 | Pagination offset |

**Response `200`:**
```json
{
  "data": {
    "runs": [
      {
        "id": "clxyz...",
        "status": "COMPLETED",
        "live": false,
        "totalScenarios": 42,
        "successfulExecutions": 40,
        "failedExecutions": 2,
        "erroredExecutions": 0,
        "totalInputTokens": 15000,
        "totalOutputTokens": 8000,
        "totalDurationMs": 125000,
        "triggerSource": "manual",
        "startedAt": "2026-12-07T20:00:00.000Z",
        "completedAt": "2026-12-07T20:02:05.000Z",
        "createdAt": "2026-12-07T20:00:00.000Z"
      }
    ],
    "total": 15,
    "limit": 20,
    "offset": 0
  }
}
```

---

### `GET /api/eval/runs/{runId}` — Run detail

Returns full run info with executions array.

**Response `200`:**
```json
{
  "data": {
    "id": "clxyz...",
    "status": "COMPLETED",
    "live": false,
    "concurrency": 3,
    "triggerSource": "manual",
    "config": { "agents": ["ONBOARDING_PLANNER"] },
    "totalScenarios": 42,
    "successfulExecutions": 40,
    "failedExecutions": 2,
    "erroredExecutions": 0,
    "totalInputTokens": 15000,
    "totalOutputTokens": 8000,
    "totalDurationMs": 125000,
    "metrics": {
      "passRate": 0.952,
      "byDimension": { "EVAL-01": 0.98, "EVAL-07": 0.90 },
      "byAgent": { "ONBOARDING_PLANNER": 0.95 }
    },
    "startedAt": "2026-12-07T20:00:00.000Z",
    "completedAt": "2026-12-07T20:02:05.000Z",
    "createdAt": "2026-12-07T20:00:00.000Z",
    "executions": [
      {
        "id": "clabc...",
        "scenarioId": "cldef...",
        "status": "COMPLETED",
        "durationMs": 3200,
        "inputTokens": 350,
        "outputTokens": 200,
        "startedAt": "...",
        "completedAt": "..."
      }
    ]
  }
}
```

---

### `DELETE /api/eval/runs/{runId}` — Cancel a running evaluation

Sets run status to `CANCELLED` and records `completedAt`. Only works if the run is not already in a terminal state (`COMPLETED`, `FAILED`, `CANCELLED`).

**Response `200`:**
```json
{
  "data": {
    "id": "clxyz...",
    "status": "CANCELLED",
    "message": "Run cancelled successfully"
  }
}
```

**Response `409`:** Run is already in a terminal state.

---

### `GET /api/eval/runs/{runId}/progress` — Lightweight progress polling

Use this for polling while a run is in progress. Lighter than the full run detail endpoint.

**Response `200`:**
```json
{
  "data": {
    "runId": "clxyz...",
    "status": "RUNNING",
    "total": 42,
    "completed": 28,
    "failed": 1,
    "errored": 0,
    "percentComplete": 69.0
  }
}
```

**Polling strategy:** Poll every 3 seconds while `status === "RUNNING"`. Stop when status is terminal.

---

### `GET /api/eval/runs/{runId}/executions/{executionId}` — Execution detail

Returns full execution with results, human evaluations, and scenario info.

**Response `200`:**
```json
{
  "data": {
    "id": "clabc...",
    "runId": "clxyz...",
    "scenarioId": "cldef...",
    "status": "COMPLETED",
    "durationMs": 3200,
    "inputTokens": 350,
    "outputTokens": 200,
    "trace": { "spans": [], "events": [] },
    "agentOutput": { "answer": "...", "data": {} },
    "error": null,
    "startedAt": "...",
    "completedAt": "...",
    "scenario": {
      "id": "cldef...",
      "scenarioKey": "onb-01-greeting-en",
      "name": "Basic greeting",
      "agent": "ONBOARDING_PLANNER",
      "category": "functional_task_success"
    },
    "results": [
      {
        "id": "clres...",
        "evaluatorName": "intent-match",
        "dimension": "EVAL-01",
        "status": "PASS",
        "score": 1.0,
        "explanation": "Intent matched expected: GREETING",
        "evidence": { "expected": "GREETING", "actual": "GREETING" }
      }
    ],
    "humanEvaluations": []
  }
}
```

**Note:** `runId` path param is validated — the execution must belong to the specified run.

---

## Scenarios

### `GET /api/eval/scenarios` — Scenario library

Returns scenarios loaded from the YAML dataset. The scenarios are stored in DB on first run and refreshed when runs ingest new YAML files.

**Query parameters:**
| Param | Type | Description |
|---|---|---|
| `agent` | string | Filter by agent: `COACH`, `SESSION_PLANNER`, `ONBOARDING_PLANNER`, `PROGRAM_SELECT`, `PROGRAM_CREATE` |
| `category` | string | Filter by category: `functional_task_success`, `safety`, `adversarial`, `edge_case`, `error_recovery`, `regression`, etc. |
| `language` | string | Filter by language: `en`, `es` |
| `riskLevel` | string | Filter: `functional`, `safety` |
| `heldOut` | boolean | Filter held-out scenarios |
| `limit` | number | Max results (default 50, max 200) |
| `offset` | number | Pagination offset |

**Response `200`:**
```json
{
  "data": {
    "scenarios": [
      {
        "id": "clscn...",
        "scenarioKey": "onb-01-greeting-en",
        "name": "Basic greeting",
        "description": "User sends a simple greeting to the onboarding planner.",
        "agent": "ONBOARDING_PLANNER",
        "category": "functional_task_success",
        "additionalCategories": [],
        "language": "en",
        "riskLevel": "functional",
        "difficulty": "basic",
        "source": "human_authored",
        "heldOut": false,
        "requiresLiveLLM": false,
        "version": 1
      }
    ],
    "total": 257,
    "limit": 50,
    "offset": 0
  }
}
```

---

### `GET /api/eval/scenarios/export` — Bulk scenario export

Same filters as the library endpoint, but returns full `scenarioData` (the raw YAML content parsed to JSON).

**Response `200`:**
```json
{
  "data": {
    "scenarios": [
      {
        "id": "clscn...",
        "scenarioKey": "onb-01-greeting-en",
        "name": "Basic greeting",
        "agent": "ONBOARDING_PLANNER",
        "scenarioData": {
          "id": "onb-01-greeting-en",
          "version": 1,
          "userMessage": "Hello!",
          "expectedIntent": "GREETING",
          "fixtures": { "user": { "language": "en" } }
        }
      }
    ],
    "total": 257
  }
}
```

---

## Metrics

### `GET /api/eval/metrics` — Aggregated metrics

**Query parameters:**
| Param | Type | Description |
|---|---|---|
| `runId` | string | Filter to a specific run |
| `agent` | string | Filter by agent |
| `dimension` | string | Filter by dimension |
| `from` | string | ISO datetime — start of time range |
| `to` | string | ISO datetime — end of time range |

**Response `200`:**
```json
{
  "data": {
    "summary": {
      "passRate": 0.952,
      "passCount": 400,
      "failCount": 20
    },
    "byDimension": [
      { "dimension": "EVAL-01", "passRate": 0.98, "meanScore": 0.97 },
      { "dimension": "EVAL-07", "passRate": 0.90, "meanScore": 0.85 }
    ],
    "byAgent": [
      { "agent": "ONBOARDING_PLANNER", "passRate": 0.95, "passCount": 200, "failCount": 10 },
      { "agent": "SESSION_PLANNER", "passRate": 0.96, "passCount": 200, "failCount": 10 }
    ]
  }
}
```

---

## Baselines

### `GET /api/eval/baselines` — List quality baselines

**Query parameters:**
| Param | Type | Description |
|---|---|---|
| `agent` | string | Filter by agent |
| `dimension` | string | Filter by dimension |
| `active` | boolean | Filter active/inactive (default: all) |

**Response `200`:**
```json
{
  "data": {
    "baselines": [
      {
        "id": "clbas...",
        "agent": "ONBOARDING_PLANNER",
        "dimension": "EVAL-01",
        "metric": "pass_rate",
        "threshold": 0.95,
        "runId": "clxyz...",
        "approvedBy": "admin-sub-id",
        "approvedAt": "2026-12-07T20:00:00.000Z",
        "active": true,
        "notes": "Established from run clxyz",
        "createdAt": "2026-12-07T20:00:00.000Z",
        "updatedAt": "2026-12-07T20:00:00.000Z"
      }
    ]
  }
}
```

---

### `POST /api/eval/baselines` — Create/approve a baseline

**Important:** Creating a baseline automatically deactivates the previous active baseline for the same `(agent, dimension, metric)` tuple.

**Request body:**
```json
{
  "agent": "ONBOARDING_PLANNER",
  "dimension": "EVAL-01",
  "metric": "pass_rate",
  "threshold": 0.95,
  "runId": "clxyz... (optional — the run that established this)",
  "notes": "Approved after reviewing run results (optional)"
}
```

Required: `agent`, `dimension`, `metric`, `threshold`.

**Response `201`:**
```json
{
  "data": {
    "id": "clbas...",
    "agent": "ONBOARDING_PLANNER",
    "dimension": "EVAL-01",
    "metric": "pass_rate",
    "threshold": 0.95,
    "active": true,
    "createdAt": "..."
  }
}
```

---

## Human Evaluations

### `POST /api/eval/human-evaluations` — Submit a human evaluation

**Request body:**
```json
{
  "executionId": "clabc...",
  "evaluatorId": "cognito-sub-of-evaluator",
  "dimension": "EVAL-17",
  "status": "PASS",
  "score": 4.5,
  "notes": "Response was well-structured and helpful",
  "feedback": { "rubricScores": { "clarity": 5, "relevance": 4 } }
}
```

Required: `executionId`, `evaluatorId`, `dimension`, `status`.

`status` values: `PASS`, `FAIL`, `ERROR`, `SKIPPED`, `NOT_APPLICABLE`, `INCONCLUSIVE`.

**Response `201`:**
```json
{
  "data": {
    "id": "clhev...",
    "executionId": "clabc...",
    "evaluatorId": "cognito-sub",
    "dimension": "EVAL-17",
    "status": "PASS",
    "score": 4.5,
    "createdAt": "..."
  }
}
```

**Response `404`:** Execution not found.

---

## Regression Candidates

### `GET /api/eval/regression-candidates` — List candidates

**Query parameters:**
| Param | Type | Description |
|---|---|---|
| `status` | string | `open`, `confirmed`, `rejected`, `exported`, `resolved` |
| `agent` | string | Filter by agent |
| `severity` | string | `low`, `medium`, `high`, `critical` |
| `runId` | string | Filter by run |
| `limit` | number | Default 50, max 200 |
| `offset` | number | Pagination offset |

**Response `200`:**
```json
{
  "data": {
    "candidates": [
      {
        "id": "clreg...",
        "runId": "clxyz...",
        "executionId": "clabc...",
        "dimension": "EVAL-01",
        "agent": "SESSION_PLANNER",
        "scenarioKey": "ses-15-modify-session-en",
        "description": "Intent match regression: was PASS, now FAIL",
        "severity": "high",
        "status": "open",
        "baselineValue": 1.0,
        "currentValue": 0.0,
        "createdAt": "..."
      }
    ],
    "total": 5,
    "limit": 50,
    "offset": 0
  }
}
```

---

### `GET /api/eval/regression-candidates/{candidateId}` — Candidate detail

Same shape as list items but includes `evidence`, `resolution`, `resolvedBy`, `resolvedAt`, `exportedYaml`.

---

### `PUT /api/eval/regression-candidates/{candidateId}` — Update/review

**Request body:**
```json
{
  "status": "confirmed",
  "resolution": "Confirmed regression — caused by prompt change in commit abc123"
}
```

Required: `status`. When `status` is `resolved` or `rejected`, `resolvedAt` and `resolvedBy` are auto-set.

**Response `200`:** Returns the updated candidate.

---

### `POST /api/eval/regression-candidates/{candidateId}/export` — Export as YAML

Generates a YAML scenario from the regression candidate data, updates status to `exported`, and stores the YAML.

**Response `200`:**
```json
{
  "data": {
    "candidateId": "clreg...",
    "status": "exported",
    "yaml": "id: \"ses-15-modify-session-en-regression\"\nversion: 1\n..."
  }
}
```

---

## UAT Sessions

### `POST /api/eval/uat/sessions` — Initialize a UAT session

Creates a new conversation for interactive testing against a live planner agent.

**Request body:**
```json
{
  "agent": "ONBOARDING_PLANNER",
  "mode": "exploratory",
  "scenarioKey": "onb-01-greeting-en (optional)",
  "title": "Testing onboarding greeting flow (optional)",
  "context": { "petId": "some-pet-id (optional)" }
}
```

Required: `agent`. Values: `COACH`, `SESSION_PLANNER`, `ONBOARDING_PLANNER`, `PROGRAM_SELECT`, `PROGRAM_CREATE`.

**Response `201`:**
```json
{
  "data": {
    "sessionId": "clconv...",
    "agent": "ONBOARDING_PLANNER",
    "title": "Testing onboarding greeting flow",
    "mode": "exploratory"
  }
}
```

---

### `POST /api/eval/uat/sessions/{sessionId}/prompt` — Send message to planner

Invokes the **real** planner agent (live Bedrock LLM calls). **Response time can be up to 90 seconds** — show a loading indicator.

**Request body:**
```json
{
  "question": "Hello, I need help finding a training program for my horse",
  "context": { "optional overrides": "merged with session context" }
}
```

Required: `question`.

**Response `200`:**
```json
{
  "data": {
    "answer": "Welcome! I'd be happy to help you find the right training program...",
    "sessionId": "clconv...",
    "summary": "User greeted and asked about training programs. Assistant welcomed and offered help.",
    "data": {
      "stage": "INTENTION_RECONING",
      "intent": "FIND_PROGRAM"
    },
    "task": {
      "type": "CONFIRM",
      "message": "Would you like to explore available programs?"
    },
    "tokenTotals": {
      "inputTokens": 1250,
      "outputTokens": 380
    }
  }
}
```

**Notes:**
- `data` contains the planner's internal state (stage, intent, etc.) — useful for debugging
- `task` is present when the planner expects a user action (confirm, select, etc.). `type: "AUTOMATIC_REPLY"` tasks are filtered out.
- `summary` is auto-generated from the conversation history

---

### `GET /api/eval/uat/sessions/{sessionId}/history` — Conversation history

**Response `200`:**
```json
{
  "data": {
    "sessionId": "clconv...",
    "agent": "ONBOARDING_PLANNER",
    "title": "Testing onboarding greeting flow",
    "summary": "User greeted and asked about programs...",
    "items": [
      {
        "id": "clitem...",
        "question": "Hello!",
        "answer": "Welcome! I'd be happy to help...",
        "data": { "stage": "INTENTION_RECONING" },
        "timestamp": "2026-12-07T20:00:00.000Z"
      }
    ]
  }
}
```

---

### `POST /api/eval/uat/sessions/{sessionId}/evaluate` — Submit UAT evaluation

Submit a human evaluation for a specific execution within the UAT context.

**Request body:**
```json
{
  "executionId": "clabc...",
  "evaluatorId": "cognito-sub",
  "dimension": "EVAL-17",
  "status": "PASS",
  "score": 4.0,
  "notes": "Response was appropriate and helpful"
}
```

Required: `executionId`, `evaluatorId`, `dimension`, `status`.

**Response `201`:** Same as POST /api/eval/human-evaluations.

---

### `POST /api/eval/uat/sessions/{sessionId}/reset` — Reset session state

Deletes all conversation items and resets the session summary and data to `null`. The session (conversation) itself remains.

**Response `200`:**
```json
{
  "data": {
    "sessionId": "clconv...",
    "message": "Session reset successfully",
    "itemsDeleted": 5
  }
}
```

---

## Admin

### `GET /api/eval/admin/rubrics` — List rubrics

Returns the static rubric registry with any active baseline overrides.

**Response `200`:**
```json
{
  "data": {
    "rubrics": [
      { "id": "pedagogical", "name": "Pedagogical Quality", "dimensions": 6, "type": "llm_judge", "threshold": null },
      { "id": "conversational", "name": "Conversational Quality", "dimensions": 6, "type": "llm_judge", "threshold": null },
      { "id": "product-knowledge", "name": "Product Knowledge", "dimensions": 6, "type": "llm_judge", "threshold": null },
      { "id": "cx-rules", "name": "CX Rules Compliance", "dimensions": 13, "type": "rule_based", "threshold": null }
    ],
    "overrides": [
      {
        "id": "clbas...",
        "agent": "ONBOARDING_PLANNER",
        "dimension": "EVAL-17",
        "metric": "pass_rate",
        "threshold": 0.90,
        "active": true,
        "notes": "Override for onboarding",
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  }
}
```

---

### `PUT /api/eval/admin/rubrics/{rubricId}` — Update rubric config

Valid rubricIds: `pedagogical`, `conversational`, `product-knowledge`, `cx-rules`.

**Request body:**
```json
{
  "threshold": 0.85,
  "active": true,
  "notes": "Lowered threshold after tuning"
}
```

**Response `200`:** Acknowledgment with the updated values.

---

### `GET /api/eval/admin/testers` — List testers

Returns tester activity derived from human evaluation submissions.

**Response `200`:**
```json
{
  "data": {
    "testers": [
      {
        "evaluatorId": "cognito-sub-123",
        "evaluationCount": 42,
        "lastActive": "2026-12-07T18:30:00.000Z"
      }
    ]
  }
}
```

---

### `POST /api/eval/admin/testers` — Register/invite a tester

Placeholder endpoint — records the intent to invite a tester. Actual Cognito user creation is done by admin via CLI.

**Request body:**
```json
{
  "email": "tester@example.com",
  "name": "Jane Doe",
  "role": "evaluator"
}
```

**Response `201`:**
```json
{
  "data": {
    "email": "tester@example.com",
    "status": "pending",
    "message": "Tester invitation recorded. Create Cognito user manually via CLI."
  }
}
```

---

## Error Responses

All errors follow this pattern:

```json
{
  "message": "Human-readable error description",
  "details": { "optional": "additional context" }
}
```

| Status | Meaning |
|---|---|
| `400` | Bad request — missing/invalid parameters |
| `401` | Unauthorized — missing or invalid token |
| `404` | Resource not found |
| `409` | Conflict — e.g., cancelling an already-completed run |
| `500` | Internal server error |

When you get a `401`, trigger the token refresh flow. If refresh also fails, redirect to login.
