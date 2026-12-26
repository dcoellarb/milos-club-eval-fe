# Eval Platform — Screen Specifications

All screens require authentication (Eval Cognito User Pool). Unauthenticated users are redirected to `/login`.

**Tech stack:** React 19, TypeScript, Tailwind CSS v4, React Router v7.

**Design principles:**
- Desktop-focused internal tool (responsive but not mobile-first)
- Dark mode via Tailwind `dark:` variants (system preference)
- Status badges: `PASS`=green, `FAIL`=red, `ERROR`=orange, `PENDING`=gray, `RUNNING`=blue, `CANCELLED`=yellow
- Severity badges: `low`=gray, `medium`=yellow, `high`=orange, `critical`=red

---

## Table of Contents

1. [App Layout & Navigation](#1-app-layout--navigation)
2. [Login Page](#2-login-page)
3. [Dashboard](#3-dashboard)
4. [Runs List](#4-runs-list)
5. [Run Detail](#5-run-detail)
6. [Execution Detail](#6-execution-detail)
7. [Scenario Library](#7-scenario-library)
8. [UAT Session](#8-uat-session)
9. [Baselines](#9-baselines)
10. [Regression Candidates](#10-regression-candidates)
11. [Regression Detail](#11-regression-detail)
12. [Admin](#12-admin)

---

## 1. App Layout & Navigation

**Route:** All authenticated routes share this layout.

**Structure:**
```
┌──────────────────────────────────────────────────┐
│  Header: Logo / "Eval Platform"    user@email ▾  │
├─────────┬────────────────────────────────────────┤
│ Sidebar │  Main Content Area                     │
│         │                                        │
│ 📊 Dashboard  │                                  │
│ ▶️ Runs       │                                  │
│ 📋 Scenarios  │                                  │
│ 💬 UAT        │                                  │
│ 📏 Baselines  │                                  │
│ ⚠️ Regressions│                                  │
│ ⚙️ Admin      │                                  │
│         │                                        │
└─────────┴────────────────────────────────────────┘
```

**Components:**
- `AppLayout` — wraps all authenticated routes with sidebar + header
- `Sidebar` — navigation links with active state highlighting (React Router `NavLink`)
- `Header` — app title, user email from auth context, logout dropdown

**Routing structure:**
```tsx
<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route element={<ProtectedRoute />}>
    <Route element={<AppLayout />}>
      <Route index element={<Dashboard />} />
      <Route path="runs" element={<RunsList />} />
      <Route path="runs/:runId" element={<RunDetail />} />
      <Route path="runs/:runId/executions/:executionId" element={<ExecutionDetail />} />
      <Route path="scenarios" element={<ScenarioLibrary />} />
      <Route path="uat" element={<UatSession />} />
      <Route path="baselines" element={<Baselines />} />
      <Route path="regressions" element={<RegressionsList />} />
      <Route path="regressions/:candidateId" element={<RegressionDetail />} />
      <Route path="admin" element={<Admin />} />
    </Route>
  </Route>
</Routes>
```

---

## 2. Login Page

**Route:** `/login`  
**API:** None (Cognito SDK direct)  
**Auth:** Public (redirect to `/` if already authenticated)

**Layout:**
- Centered card on a neutral background
- App logo/title at top
- Email input (type="email", required)
- Password input (type="password", required)
- "Sign In" button (full width)
- Error message area below the button

**Behavior:**
- On submit: call Cognito `InitiateAuth` with `USER_PASSWORD_AUTH`
- On success: store tokens (IdToken, AccessToken, RefreshToken), redirect to `/` or the return URL from location state
- On `NEW_PASSWORD_REQUIRED` challenge: show inline "Set New Password" form with new password + confirm fields, then call `RespondToAuthChallenge`
- On error: display error message (e.g. "Incorrect username or password")
- Disable button + show spinner during auth request

**No sign-up link.** Users are created by admin only.

---

## 3. Dashboard

**Route:** `/` (index)  
**API calls on mount:**
- `GET /api/eval/runs?limit=10` — recent runs
- `GET /api/eval/metrics` — aggregated metrics
- `GET /api/eval/regression-candidates?status=open&limit=5` — open regressions
- `GET /api/eval/baselines?active=true` — active baselines count

**Layout:**

### Summary Cards (top row, 4 cards)
| Card | Value | Source |
|---|---|---|
| Total Runs | Count from runs list | `runs.total` |
| Overall Pass Rate | Percentage | `metrics.summary.passRate` |
| Active Baselines | Count | `baselines.length` |
| Open Regressions | Count (badge: red if > 0) | `regressionCandidates.total` |

### Pass Rates by Agent (middle section)
Table or horizontal bar visualization:
| Agent | Pass Rate | Pass | Fail |
|---|---|---|---|
| ONBOARDING_PLANNER | 95.2% | 200 | 10 |
| SESSION_PLANNER | 93.8% | 188 | 12 |
| ... | ... | ... | ... |

Source: `metrics.byAgent`

### Recent Runs (bottom section)
Table showing last 10 runs:
| Column | Source |
|---|---|
| Status | Badge (colored by status) |
| Type | `live` ? "Live" : "Mocked" |
| Scenarios | `totalScenarios` |
| Pass Rate | `successfulExecutions / totalScenarios * 100` |
| Duration | `totalDurationMs` formatted (e.g. "2m 5s") |
| Created | `createdAt` relative (e.g. "2 hours ago") |

Each row is clickable → navigates to `/runs/{runId}`.

### Quick Actions
- **"New Run"** button → opens a modal/dialog to configure and trigger a run (see [New Run Modal](#new-run-modal))
- **"UAT Session"** button → navigates to `/uat`

### New Run Modal
Fields:
- **Mode**: Toggle — "Mocked" (default) / "Live" (warning: costs Bedrock credits)
- **Agents**: Multi-select checkboxes — COACH, SESSION_PLANNER, ONBOARDING_PLANNER, PROGRAM_SELECT, PROGRAM_CREATE. Default: all.
- **Categories**: Multi-select — functional_task_success, safety, adversarial, edge_case, error_recovery, regression. Default: all.
- **Max Scenarios**: Number input (optional, blank = all matching)
- **Concurrency**: Number input (default 3, range 1–10)
- **"Start Run"** button → `POST /api/eval/runs` → navigate to `/runs/{runId}`

---

## 4. Runs List

**Route:** `/runs`  
**API:** `GET /api/eval/runs` with query params

**Layout:**

### Filters Bar (top)
- **Status** dropdown: All, PENDING, RUNNING, COMPLETED, FAILED, CANCELLED
- **Type** dropdown: All, Live, Mocked
- **Date range** (optional): From / To date pickers
- **"New Run"** button (right-aligned) → opens New Run Modal

### Runs Table
| Column | Description |
|---|---|
| ID | Truncated CUID (first 8 chars), clickable |
| Status | Colored badge |
| Type | "Live" / "Mocked" |
| Scenarios | Total count |
| ✅ Pass | `successfulExecutions` |
| ❌ Fail | `failedExecutions` |
| ⚠️ Error | `erroredExecutions` |
| Duration | Formatted from `totalDurationMs` |
| Created | Formatted datetime |

Click row → `/runs/{runId}`

### Pagination
- Show 20 per page
- Previous / Next buttons with page indicator
- Use `limit` and `offset` query params

---

## 5. Run Detail

**Route:** `/runs/:runId`  
**API calls:**
- `GET /api/eval/runs/{runId}` — full run with executions
- If `status === "RUNNING"`: poll `GET /api/eval/runs/{runId}/progress` every 3 seconds

**Layout:**

### Header
- Breadcrumb: Runs > Run {id}
- **Status badge** (large)
- **Timing**: "Started: {time} → Completed: {time} ({duration})"
- **Token usage**: "Input: {inputTokens} / Output: {outputTokens}"
- **Cancel button** (only if PENDING or RUNNING) → `DELETE /api/eval/runs/{runId}` with confirmation dialog

### Progress Bar (if RUNNING)
- Shows `percentComplete` from progress endpoint
- Text: "{completed}/{total} scenarios ({percentComplete}%)"
- Animated/pulsing while running
- Auto-refresh via polling (stop when status becomes terminal)

### Metrics Summary
Three columns:
1. **Overall**: Pass rate percentage (large number), pass/fail/error counts
2. **By Dimension**: Table of dimension → pass rate, mean score
3. **By Agent**: Table of agent → pass rate, pass count, fail count

Source: `run.metrics` JSON field

### Executions Table
| Column | Description |
|---|---|
| Scenario | `scenario.scenarioKey` (or scenarioId if no scenario relation) |
| Agent | From scenario |
| Status | Colored badge |
| Duration | `durationMs` formatted |
| Tokens | `inputTokens + outputTokens` |
| Actions | "View" link |

Click row → `/runs/{runId}/executions/{executionId}`

Sortable by status, duration, tokens.

---

## 6. Execution Detail

**Route:** `/runs/:runId/executions/:executionId`  
**API:** `GET /api/eval/runs/{runId}/executions/{executionId}`

**Layout:**

### Header
- Breadcrumb: Runs > Run {runId} > Execution {id}
- **Status badge**
- **Scenario**: "{scenario.name}" ({scenario.scenarioKey})
- **Agent**: {scenario.agent}
- **Duration**: {durationMs}ms
- **Tokens**: Input {inputTokens} / Output {outputTokens}

### Evaluator Results Table
| Column | Description |
|---|---|
| Evaluator | `evaluatorName` |
| Dimension | `dimension` (e.g. "EVAL-01") |
| Status | PASS/FAIL/ERROR badge |
| Score | Numeric (0–1 or 1–5) |
| Explanation | Truncated, expandable |

Click a row to expand and show full `evidence` JSON.

### Agent Output (collapsible section)
- JSON viewer showing `agentOutput` field
- Syntax highlighted, collapsible tree structure
- Key fields to surface: `answer`, `data.stage`, `data.intent`

### Execution Trace (collapsible section)
- JSON viewer showing `trace` field
- Shows spans, events, timing, token usage breakdown

### Error Details (if applicable)
- Red alert box showing `error` field if present

### Human Evaluation Form
- **Dimension** dropdown: EVAL-01 through EVAL-24, CX-01 through CX-13
- **Status**: PASS / FAIL radio buttons (also INCONCLUSIVE, SKIPPED options)
- **Score**: Slider or number input (1–5 scale, 0.5 increments)
- **Notes**: Textarea
- **Submit** button → `POST /api/eval/human-evaluations` with `{ executionId, evaluatorId: currentUser.sub, dimension, status, score, notes }`
- Success: show toast, add to existing evaluations list

### Existing Human Evaluations
Table of previously submitted human evals:
| Evaluator | Dimension | Status | Score | Notes | Date |
|---|---|---|---|---|---|

---

## 7. Scenario Library

**Route:** `/scenarios`  
**API:** `GET /api/eval/scenarios`

**Layout:**

### Filters Bar
- **Agent** dropdown: All, COACH, SESSION_PLANNER, ONBOARDING_PLANNER, PROGRAM_SELECT, PROGRAM_CREATE
- **Category** dropdown: All, functional_task_success, safety, adversarial, edge_case, error_recovery, regression
- **Language** dropdown: All, en, es
- **Risk Level** dropdown: All, functional, safety
- **Held Out** toggle: All / Yes / No
- **Search** text input: filters by name or key (client-side or via query param)
- **Export** button (right-aligned) → `GET /api/eval/scenarios/export` with current filters → download as JSON

### Scenarios Table
| Column | Description |
|---|---|
| Key | `scenarioKey` (e.g. "onb-01-greeting-en") |
| Name | Scenario name |
| Agent | Badge |
| Category | Category |
| Language | "en" / "es" |
| Risk | "functional" / "safety" |
| Difficulty | "basic" / "intermediate" / "advanced" |
| Held Out | ✅ / — |

Click row → expand inline to show description, additional categories, source, requiresLiveLLM.

### Pagination
- 50 per page, with limit/offset controls

---

## 8. UAT Session

**Route:** `/uat`  
**API calls:**
- `POST /api/eval/uat/sessions` — create session
- `POST /api/eval/uat/sessions/{sessionId}/prompt` — send message
- `GET /api/eval/uat/sessions/{sessionId}/history` — load history
- `POST /api/eval/uat/sessions/{sessionId}/evaluate` — submit eval
- `POST /api/eval/uat/sessions/{sessionId}/reset` — reset session

**Two-phase UI:**

### Phase 1: Session Setup (before session created)
- **Agent** dropdown (required): COACH, SESSION_PLANNER, ONBOARDING_PLANNER, PROGRAM_SELECT, PROGRAM_CREATE
- **Mode** toggle: Exploratory (default) / Scenario
- **Scenario Key** text input (optional, shown if mode=scenario)
- **Title** text input (optional)
- **Context** JSON textarea (optional, for petId overrides etc.)
- **"Start Session"** button → `POST /api/eval/uat/sessions` → transition to Phase 2

### Phase 2: Chat Interface (after session created)

```
┌──────────────────────────────────────────────────┐
│  Agent: ONBOARDING_PLANNER | Session: clconv...  │
│  Title: "Testing greeting" | Mode: exploratory   │
│  [Reset] [New Session]                           │
├──────────────────────────────────────────────────┤
│                                                  │
│  User: Hello, I need help finding a program      │
│  ┌─ Agent ─────────────────────────────────────┐ │
│  │ Welcome! I'd be happy to help you find the  │ │
│  │ right training program for your horse...     │ │
│  │                                              │ │
│  │ ▸ Data: { stage: "INTENTION_RECONING" }     │ │
│  │ ▸ Task: { type: "CONFIRM", message: "..." } │ │
│  │ Tokens: 1250 in / 380 out                   │ │
│  │ [👍 Evaluate]                                │ │
│  └──────────────────────────────────────────────┘ │
│                                                  │
│  User: Yes, let's explore dressage programs      │
│  ┌─ Agent ─────────────────────────────────────┐ │
│  │ Great choice! Here are the dressage...      │ │
│  │ ...                                          │ │
│  └──────────────────────────────────────────────┘ │
│                                                  │
├──────────────────────────────────────────────────┤
│  [Type your message...                    ] [Send]│
└──────────────────────────────────────────────────┘
```

**Chat message components:**
- **User message**: Right-aligned bubble, plain text
- **Agent response**: Left-aligned card with:
  - Answer text (main content)
  - Collapsible "Data" accordion (shows `data` JSON — planner state)
  - Collapsible "Task" accordion (shows `task` if present — pending user action)
  - Token usage line (subtle, small text)
  - **"Evaluate" button** → opens inline eval form

**Inline evaluation form** (expands below the message):
- Dimension dropdown
- PASS / FAIL radio
- Score (1–5 slider)
- Notes textarea
- Submit → `POST /api/eval/uat/sessions/{sessionId}/evaluate`

**Loading state:**
- After sending a message, show a typing indicator / spinner in the agent response area
- **Important:** UAT prompt can take up to **90 seconds** (live Bedrock calls). Show a persistent loading state with a message like "Agent is thinking... (this may take up to 90 seconds)"
- Disable the input while waiting

**Reset button:**
- Confirmation dialog: "This will delete all conversation history. Continue?"
- On confirm: `POST /api/eval/uat/sessions/{sessionId}/reset`
- Clear the chat display, keep the session

**New Session button:**
- Returns to Phase 1 (session setup)

**Load history on mount:**
- If returning to a session (e.g. from navigation), call `GET /api/eval/uat/sessions/{sessionId}/history`
- Render all items in the chat display
- Note: session ID could be stored in URL query param or React state

---

## 9. Baselines

**Route:** `/baselines`  
**API:**
- `GET /api/eval/baselines` — list
- `POST /api/eval/baselines` — create

**Layout:**

### Filters Bar
- **Agent** dropdown: All + each agent
- **Dimension** text input or dropdown
- **Active** toggle: All / Active only / Inactive only

### Baselines Table
| Column | Description |
|---|---|
| Agent | Agent name badge |
| Dimension | e.g. "EVAL-01" |
| Metric | "pass_rate" or "mean_score" |
| Threshold | Numeric value |
| Run ID | Truncated, clickable → /runs/{runId} |
| Approved By | Evaluator ID (truncated) |
| Active | ✅ / ❌ |
| Created | Formatted date |

### Create Baseline Button → Modal
Fields:
- **Agent** (required): dropdown with all AIAgents values
- **Dimension** (required): text input (e.g. "EVAL-01", "CX-09")
- **Metric** (required): dropdown — "pass_rate", "mean_score"
- **Threshold** (required): number input (0.0 – 1.0 for pass_rate, 1.0 – 5.0 for mean_score)
- **Run ID** (optional): text input (reference run)
- **Notes** (optional): textarea

**Important behavior:** Creating a new baseline automatically deactivates the previous active baseline for the same (agent, dimension, metric). Show a warning: "This will deactivate the current active baseline for {agent} / {dimension} / {metric}."

---

## 10. Regression Candidates

**Route:** `/regressions`  
**API:** `GET /api/eval/regression-candidates`

**Layout:**

### Filters Bar
- **Status** dropdown: All, open, confirmed, rejected, exported, resolved
- **Agent** dropdown: All + each agent
- **Severity** dropdown: All, low, medium, high, critical
- **Run ID** text input (optional filter)

### Candidates Table
| Column | Description |
|---|---|
| Scenario Key | `scenarioKey` |
| Agent | Badge |
| Dimension | e.g. "EVAL-01" |
| Severity | Colored badge |
| Status | Colored badge |
| Baseline | `baselineValue` |
| Current | `currentValue` |
| Delta | `currentValue - baselineValue` (red if negative) |
| Created | Formatted date |

Click row → `/regressions/{candidateId}`

### Pagination
- 50 per page

---

## 11. Regression Detail

**Route:** `/regressions/:candidateId`  
**API:**
- `GET /api/eval/regression-candidates/{candidateId}` — detail
- `PUT /api/eval/regression-candidates/{candidateId}` — update status
- `POST /api/eval/regression-candidates/{candidateId}/export` — export YAML

**Layout:**

### Header
- Breadcrumb: Regressions > {scenarioKey}
- **Severity badge** (large)
- **Status badge** (large)
- **Agent**: badge
- **Dimension**: text

### Details Card
| Field | Value |
|---|---|
| Description | Full text |
| Baseline Value | Number |
| Current Value | Number |
| Delta | Colored (red if regression) |
| Run ID | Clickable → /runs/{runId} |
| Execution ID | Clickable → execution detail |

### Evidence (collapsible)
- JSON viewer showing `evidence` field

### Status Update Form
- **Status** dropdown: open, confirmed, rejected, exported, resolved
- **Resolution** textarea (shown when status is resolved/rejected)
- **Save** button → `PUT /api/eval/regression-candidates/{candidateId}`
- Shows `resolvedBy` and `resolvedAt` if already resolved

### Export Button
- **"Export as YAML"** button → `POST /api/eval/regression-candidates/{candidateId}/export`
- On success: display the generated YAML in a code block with copy button
- Status automatically updated to "exported"

---

## 12. Admin

**Route:** `/admin`  
**Two tabs:** Rubrics | Testers

### Rubrics Tab
**API:** `GET /api/eval/admin/rubrics`

**Rubrics Table:**
| Column | Description |
|---|---|
| ID | Rubric identifier |
| Name | Human-readable name |
| Dimensions | Count of evaluation dimensions |
| Type | "llm_judge" or "rule_based" |
| Threshold | Default threshold (from baseline overrides) |

**Baseline Overrides Table** (below rubrics):
| Agent | Dimension | Metric | Threshold | Active | Notes |
|---|---|---|---|---|---|

**Update Rubric:** Click a rubric row → expand inline form with threshold, active toggle, notes → `PUT /api/eval/admin/rubrics/{rubricId}`

### Testers Tab
**API:**
- `GET /api/eval/admin/testers` — list
- `POST /api/eval/admin/testers` — register

**Testers Table:**
| Column | Description |
|---|---|
| Evaluator ID | Cognito sub (truncated) |
| Evaluations | Count |
| Last Active | Formatted date |

**Register Tester Button → Modal:**
- Email (required)
- Name (optional)
- Role (optional): "evaluator" / "admin"
- Submit → `POST /api/eval/admin/testers`
- Note: This records the intent. Actual Cognito user creation is done by admin via CLI. Show this guidance in the modal.

---

## Shared Components

### StatusBadge
```tsx
// Colors by status
const STATUS_COLORS = {
  PASS: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  FAIL: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  ERROR: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  PENDING: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
  RUNNING: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  CANCELLED: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  COMPLETED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  SKIPPED: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400",
};
```

### SeverityBadge
```tsx
const SEVERITY_COLORS = {
  low: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
  medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};
```

### JsonViewer
- Collapsible tree viewer for JSON data
- Syntax highlighted
- Copy-to-clipboard button
- Used in: Execution Detail (trace, agentOutput, evidence), Regression Detail (evidence)

### Pagination
- Reusable component: Previous / Next / page indicator
- Props: `total`, `limit`, `offset`, `onChange`

### DataTable
- Reusable sortable table component
- Column definitions with custom renderers
- Row click handler
- Empty state message

### LoadingSpinner
- Centered spinner with optional message text
- Used across all pages during data fetching

### ConfirmDialog
- Modal with title, message, confirm/cancel buttons
- Used for: cancel run, reset UAT session, create baseline warning

### Toast/Notification
- Success/error/info toast messages
- Auto-dismiss after 5 seconds
- Used for: human eval submitted, baseline created, regression status updated
