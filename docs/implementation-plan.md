# Implementation Plan — Milos Club Eval Platform Frontend

> **Last updated:** 2026-12-07
>
> Track progress by updating the status checkbox on each task:
> - `[ ]` Not started
> - `[~]` In progress
> - `[x]` Complete
> - `[!]` Blocked (add note)

---

## Current State

Phase 1–4 complete. Foundation + core screens + scenarios & UAT + quality management all in place. Phase 4 adds: Baselines (filtered table + create modal with deactivation warning), Regressions List (4 filters + paginated table with severity badges + delta coloring), Regression Detail (details card, evidence JSON, status update form, YAML export with copy). `tsc`, `lint`, and `build` all pass clean.

---

## Phase 1: Foundation

Everything else depends on this phase. Must be completed first.

### 1.1 Environment Configuration

- [x] Create `.env.development` with Cognito + API Gateway values
- [x] Create `.env.example` (committed, no real values)
- [x] Verify `.gitignore` excludes `.env*` files (except `.env.example`)
- [x] Update `src/vite-env.d.ts` with `ImportMetaEnv` type declarations
- [x] Create `src/config.ts` — centralized config module
- [x] Update `vite.config.ts` with `/api` proxy + `@` path alias

### 1.2 TypeScript Types

- [x] Create `src/types/eval.ts` with all const-enum objects, interfaces, and request/response types from `docs/data-models.md`
- [x] Add paginated response wrappers (`PaginatedRuns`, `PaginatedScenarios`, etc.)
- [x] Update `src/types/index.ts` to re-export from `eval.ts`

### 1.3 Auth Layer

- [x] Install `@aws-sdk/client-cognito-identity-provider` (SDK v3)
- [x] Create `src/services/auth.ts` — Cognito SDK calls: `login`, `completeNewPasswordChallenge`, `refreshTokens`, `logout`, `getStoredTokens`, `isTokenExpired`
- [x] Create `src/contexts/AuthContext.tsx` — `AuthProvider` component
- [x] Create `src/contexts/authContextDef.ts` — context + type definitions (separated for react-refresh)
- [x] Create `src/hooks/useAuth.ts` — `useAuth` hook

### 1.4 API Client

- [x] Create `src/services/api.ts` — `evalFetch` with token injection, 401 refresh + retry, refresh mutex, `evalGet`/`evalPost`/`evalPut`/`evalDelete`, `ApiError` class
- [x] Create `src/services/evalApi.ts` — 22 typed endpoint functions covering all 28 API routes
- [x] Wire `initApiClient` in `AuthProvider` useEffect

### 1.5 Login Page

- [x] Create `src/pages/LoginPage.tsx` — email + password form, error display, `NEW_PASSWORD_REQUIRED` challenge, loading state, redirect after login
- [x] Tailwind styling: centered card, dark mode support

### 1.6 App Shell (Layout, Routing, Protected Routes)

- [x] Create `src/components/ProtectedRoute.tsx` — redirects to `/login` if unauthenticated
- [x] Create `src/components/layout/AppLayout.tsx` — sidebar + header + `<Outlet />`
- [x] Create `src/components/layout/Sidebar.tsx` — nav links with `NavLink` active state
- [x] Create `src/components/layout/Header.tsx` — app title, user email, logout dropdown
- [x] Update `src/App.tsx` with full route config (11 routes)
- [x] Update `src/main.tsx` with `BrowserRouter` + `AuthProvider` + `ToastProvider`
- [x] Create 10 placeholder page components for all routes

### 1.7 Shared UI Components

- [x] `StatusBadge` — colored badges for all status values including regression statuses
- [x] `SeverityBadge` — colored badges for low/medium/high/critical
- [x] `LoadingSpinner` — centered spinner with optional message
- [x] `Pagination` — previous/next with page indicator
- [x] `ConfirmDialog` — native `<dialog>` modal with confirm/cancel
- [x] `Toast` + `ToastProvider` + `useToast` hook — success/error/info, auto-dismiss 5s
- [x] `JsonViewer` — collapsible with copy button
- [x] `DataTable` — generic sortable table with column defs, row click, empty state

---

## Phase 2: Core Screens

### 2.0 Utility Helpers

- [x] Create `src/utils/format.ts` — `formatDuration`, `formatRelativeTime`, `formatDateTime`, `truncateId`, `formatPercent`

### 2.1 Dashboard (`/`)

- [x] Summary cards row: Total Runs, Overall Pass Rate, Active Baselines, Open Regressions
- [x] Pass Rates by Agent table (from `metrics.byAgent`)
- [x] Recent Runs table (last 10, clickable rows → `/runs/:runId`)
- [x] Quick actions: "New Run" button (opens modal), "UAT Session" button (→ `/uat`)
- [x] New Run Modal: mode toggle (Mocked/Live), agent multi-select chips, category multi-select chips, max scenarios, concurrency → `createRun` → navigate to run detail
- [x] API calls on mount: `listRuns`, `getMetrics`, `listRegressionCandidates`, `listBaselines` (parallel with `Promise.all`)

**Files:** `src/pages/Dashboard.tsx`, `src/components/NewRunModal.tsx`

### 2.2 Runs List (`/runs`)

- [x] Filters bar: status dropdown, "New Run" button
- [x] Runs table: ID (truncated), status badge, type, scenarios count, pass/fail/error counts, duration, created date
- [x] Clickable rows → `/runs/:runId`
- [x] Pagination (20 per page, `limit`/`offset`)

**Files:** `src/pages/RunsList.tsx`

### 2.3 Run Detail (`/runs/:runId`)

- [x] Header: breadcrumb, status badge, type, timing, token usage, cancel button (if RUNNING/PENDING)
- [x] Progress bar with polling: poll `getRunProgress` every 3s while RUNNING, animated bar, stops on terminal status
- [x] Metrics summary: overall pass rate + counts, by dimension, by agent (from `run.metrics` JSON)
- [x] Executions table: scenario key, agent, status badge, duration, tokens, View link, clickable rows
- [x] Cancel run: confirmation dialog → `cancelRun(runId)`

**Files:** `src/pages/RunDetail.tsx`

### 2.4 Execution Detail (`/runs/:runId/executions/:executionId`)

- [x] Header: breadcrumb, status badge, scenario name/key, agent, duration, tokens
- [x] Evaluator Results table: evaluator name, dimension, status badge, score, expandable explanation + evidence JSON
- [x] Agent Output section (collapsible): JSON viewer for `agentOutput`
- [x] Execution Trace section (collapsible): JSON viewer for `trace`
- [x] Error Details: red alert box if `error` present
- [x] Human Evaluation form: dimension dropdown (EVAL-01–24, CX-01–13), PASS/FAIL/INCONCLUSIVE/SKIPPED radio, score input (1–5, 0.5 steps), notes textarea → `submitHumanEval`
- [x] Existing Human Evaluations table

**Files:** `src/pages/ExecutionDetail.tsx`

---

## Phase 3: Scenarios & UAT

### 3.1 Scenario Library (`/scenarios`)

- [x] Filters bar: agent dropdown, category dropdown, language dropdown, risk level, held-out toggle, search text input
- [x] Export button → `exportScenarios` with current filters → download JSON
- [x] Scenarios table: key, name, agent badge, category, language, risk, difficulty, held-out indicator
- [x] Expandable rows: description, additional categories, source, requiresLiveLLM
- [x] Pagination (50 per page)

**Files:** `src/pages/ScenarioLibrary.tsx`

### 3.2 UAT Session (`/uat`)

- [x] Phase 1 — Session Setup: agent dropdown, mode toggle (exploratory/scenario), scenario key input, title, context JSON textarea, "Start Session" button → `createUatSession`
- [x] Phase 2 — Chat Interface:
  - [x] Session header bar: agent, session ID, title, mode, Reset + New Session buttons
  - [x] Chat message display: user bubbles (right), agent cards (left) with answer, collapsible data/task accordions, token line, "Evaluate" button
  - [x] Message input + Send button (disabled while awaiting response)
  - [x] Loading state: typing indicator with "Agent is thinking... (this may take up to 90 seconds)" message
  - [x] Inline evaluation form per message: dimension, PASS/FAIL, score slider, notes → `submitUatEval`
  - [x] Reset: confirmation dialog → `resetUatSession` → clear chat
  - [x] New Session: return to Phase 1
  - [ ] Load history on mount if returning to existing session

**Files:** `src/pages/UatSession.tsx`, `src/components/uat/ChatMessage.tsx`, `src/components/uat/SessionSetup.tsx`, `src/components/uat/InlineEvalForm.tsx`

---

## Phase 4: Quality Management

### 4.1 Baselines (`/baselines`)

- [x] Filters bar: agent dropdown, dimension input, active toggle
- [x] Baselines table: agent badge, dimension, metric, threshold, run ID (clickable), approved by, active indicator, created date
- [x] "Create Baseline" button → modal:
  - Agent dropdown, dimension input, metric dropdown (pass_rate/mean_score), threshold number, optional run ID, optional notes
  - Warning: "This will deactivate the current active baseline for {agent}/{dimension}/{metric}"
  - Submit → `createBaseline`

**Files:** `src/pages/Baselines.tsx`, `src/components/CreateBaselineModal.tsx`

### 4.2 Regression Candidates (`/regressions`)

- [x] Filters bar: status dropdown, agent dropdown, severity dropdown, run ID input
- [x] Candidates table: scenario key, agent badge, dimension, severity badge, status badge, baseline value, current value, delta (red if negative), created date
- [x] Clickable rows → `/regressions/:candidateId`
- [x] Pagination (50 per page)

**Files:** `src/pages/RegressionsList.tsx`

### 4.3 Regression Detail (`/regressions/:candidateId`)

- [x] Header: breadcrumb, severity badge, status badge, agent badge, dimension
- [x] Details card: description, baseline value, current value, delta, run ID (clickable), execution ID (clickable)
- [x] Evidence section (collapsible): JSON viewer
- [x] Status Update form: status dropdown, resolution textarea (shown for resolved/rejected) → `updateRegressionCandidate`
- [x] Export button: "Export as YAML" → `exportRegressionYaml` → display YAML in code block with copy button

**Files:** `src/pages/RegressionDetail.tsx`

---

## Phase 5: Admin

### 5.1 Admin Page (`/admin`)

- [ ] Tab navigation: Rubrics | Testers
- [ ] **Rubrics tab:**
  - Rubrics table: ID, name, dimensions count, type, threshold
  - Baseline Overrides table: agent, dimension, metric, threshold, active, notes
  - Inline edit on rubric row click: threshold, active toggle, notes → `updateRubric`
- [ ] **Testers tab:**
  - Testers table: evaluator ID (truncated), evaluation count, last active date
  - "Register Tester" button → modal: email, name, role dropdown → `registerTester`
  - Note in modal: "Actual Cognito user creation is done by admin via CLI"

**Files:** `src/pages/Admin.tsx`, `src/components/admin/RubricsTab.tsx`, `src/components/admin/TestersTab.tsx`, `src/components/RegisterTesterModal.tsx`

---

## Phase 6: Polish & Hardening

### 6.1 Error Handling & Edge Cases

- [ ] Global error boundary component
- [ ] 404 page for unknown routes
- [ ] Empty state designs for all tables (no runs, no scenarios, etc.)
- [ ] Network error handling (offline, timeouts)
- [ ] API error display (parse `{ message, details }` error format)

### 6.2 UX Polish

- [ ] Dark mode verification across all screens
- [ ] Loading skeletons for page loads (beyond basic spinner)
- [ ] Relative time formatting (e.g., "2 hours ago") for dates
- [ ] Duration formatting helper (e.g., "2m 5s" from milliseconds)
- [ ] Truncated IDs with copy-on-click
- [ ] Keyboard navigation for modals (Escape to close)
- [ ] Focus management on route changes

### 6.3 Build & Deploy Readiness

- [ ] Create `.env.staging` and `.env.production` files (or document for CI)
- [ ] Verify `pnpm build` succeeds with no type errors
- [ ] Verify `pnpm lint` passes
- [ ] Test production build with `pnpm preview`
- [ ] Remove any placeholder/scaffold code (default Vite template content)

---

## Dependency Graph

```
Phase 1.1 (Env Config)
  └─► Phase 1.3 (Auth) ──► Phase 1.4 (API Client) ──► Phase 2+ (All screens)
Phase 1.2 (Types) ──────► Phase 1.4 (API Client) ──► Phase 2+ (All screens)
Phase 1.5 (Login) ◄───── Phase 1.3 (Auth)
Phase 1.6 (App Shell) ◄─ Phase 1.3 (Auth) + Phase 1.5 (Login)
Phase 1.7 (Shared UI) ──► Phase 2+ (All screens)

Phase 2.1 (Dashboard) ──► Standalone (after Phase 1)
Phase 2.2 (Runs List) ──► Standalone (after Phase 1)
Phase 2.3 (Run Detail) ◄─ Phase 2.2
Phase 2.4 (Exec Detail) ◄─ Phase 2.3

Phase 3.1 (Scenarios) ──► Standalone (after Phase 1)
Phase 3.2 (UAT) ────────► Standalone (after Phase 1)

Phase 4.1 (Baselines) ──► Standalone (after Phase 1)
Phase 4.2 (Regressions List) ──► Standalone (after Phase 1)
Phase 4.3 (Regression Detail) ◄─ Phase 4.2

Phase 5.1 (Admin) ──────► Standalone (after Phase 1)

Phase 6 (Polish) ───────► After all screens complete
```

---

## File Tree (Target)

✅ = exists, 📌 = to build in Phase 2–5

```
src/
├── config.ts                          ✅
├── vite-env.d.ts                      ✅
├── main.tsx                           ✅
├── App.tsx                            ✅
├── index.css                          ✅
├── types/
│   ├── eval.ts                        ✅
│   └── index.ts                       ✅
├── services/
│   ├── auth.ts                        ✅
│   ├── api.ts                         ✅
│   └── evalApi.ts                     ✅
├── contexts/
│   ├── AuthContext.tsx                 ✅
│   ├── authContextDef.ts              ✅
│   └── toastContext.ts                ✅
├── hooks/
│   ├── useAuth.ts                     ✅
│   └── useToast.ts                    ✅
├── components/
│   ├── ProtectedRoute.tsx             ✅
│   ├── NewRunModal.tsx                📌
│   ├── CreateBaselineModal.tsx        📌
│   ├── RegisterTesterModal.tsx        📌
│   ├── layout/
│   │   ├── AppLayout.tsx              ✅
│   │   ├── Sidebar.tsx                ✅
│   │   └── Header.tsx                 ✅
│   ├── ui/
│   │   ├── StatusBadge.tsx            ✅
│   │   ├── SeverityBadge.tsx          ✅
│   │   ├── LoadingSpinner.tsx         ✅
│   │   ├── Pagination.tsx             ✅
│   │   ├── ConfirmDialog.tsx          ✅
│   │   ├── Toast.tsx                  ✅
│   │   ├── JsonViewer.tsx             ✅
│   │   └── DataTable.tsx              ✅
│   ├── uat/
│   │   ├── ChatMessage.tsx            📌
│   │   ├── SessionSetup.tsx           📌
│   │   └── InlineEvalForm.tsx         📌
│   └── admin/
│       ├── RubricsTab.tsx             📌
│       └── TestersTab.tsx             📌
└── pages/
    ├── LoginPage.tsx                  ✅
    ├── Dashboard.tsx                  ✅ (placeholder → Phase 2)
    ├── RunsList.tsx                   ✅ (placeholder → Phase 2)
    ├── RunDetail.tsx                  ✅ (placeholder → Phase 2)
    ├── ExecutionDetail.tsx            ✅ (placeholder → Phase 2)
    ├── ScenarioLibrary.tsx            ✅ (placeholder → Phase 3)
    ├── UatSession.tsx                 ✅ (placeholder → Phase 3)
    ├── Baselines.tsx                  ✅ (placeholder → Phase 4)
    ├── RegressionsList.tsx            ✅ (placeholder → Phase 4)
    ├── RegressionDetail.tsx           ✅ (placeholder → Phase 4)
    └── Admin.tsx                      ✅ (placeholder → Phase 5)
```

---

## Notes

- **Auth SDK:** Use `@aws-sdk/client-cognito-identity-provider` (SDK v3, modular) — not `amazon-cognito-identity-js` (older, heavier).
- **API responses:** All wrapped in `{ data: T }` — unwrap in `evalApi.ts` service layer.
- **UAT timeout:** Prompts can take up to 90 seconds. Must show persistent loading state.
- **Run polling:** Poll `getRunProgress` every 3 seconds while status is `RUNNING`. Stop on terminal status.
- **Baseline warning:** Creating a baseline auto-deactivates the previous one for the same (agent, dimension, metric) tuple. Surface this in the UI.
- **No sign-up:** Login only. Users are admin-created via CLI.
