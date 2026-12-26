# Milos Club Eval Platform — Frontend Documentation

## Overview

The Eval Platform is an internal tool for evaluating and quality-assuring the Milos Pet Club AI planner agents (Onboarding, Program Select, Program Create, Session Planner, Coach). It provides:

- **Evaluation Runs** — Trigger and monitor automated evaluation suites against 257+ test scenarios
- **UAT Sessions** — Interactive chat with live planner agents for manual testing
- **Quality Baselines** — Set and track quality thresholds per agent and dimension
- **Regression Detection** — Identify, review, and export quality regressions
- **Metrics Dashboard** — Aggregated pass rates by agent and evaluation dimension
- **Admin** — Manage rubrics and testers

## Architecture

```
┌─────────────────────┐         ┌─────────────────────────────────┐
│   Eval Frontend     │         │   Backend (AWS)                 │
│   (React SPA)       │  HTTPS  │                                 │
│                     │────────▶│  API Gateway  (/api/eval/*)     │
│  - Login (Cognito)  │         │       │                         │
│  - Dashboard        │         │       ▼                         │
│  - Runs / Detail    │         │  28 Lambda Functions            │
│  - Scenarios        │         │       │                         │
│  - UAT Chat         │         │       ▼                         │
│  - Baselines        │         │  PostgreSQL (Prisma)            │
│  - Regressions      │         │  + Bedrock (for UAT/eval)       │
│  - Admin            │         │                                 │
└─────────────────────┘         └─────────────────────────────────┘
         │
         │ Cognito Auth
         ▼
┌─────────────────────┐
│  Eval User Pool     │
│  (separate from     │
│   main app pool)    │
└─────────────────────┘
```

**Key architectural points:**
- The eval API uses a **dedicated Cognito User Pool** — completely separate from the main app and RAG admin pools
- All 28 API routes require an eval pool `IdToken` in the `Authorization` header
- No sign-up flow — users are created by admin via AWS CLI
- UAT prompt endpoint invokes **real** Bedrock LLM calls (up to 90s response time)

## Documentation Index

| Document | Description |
|---|---|
| [auth-flow.md](./auth-flow.md) | Cognito authentication — login, token refresh, protected routes, React auth context |
| [api-reference.md](./api-reference.md) | All 28 API endpoints — methods, request/response shapes, query params, error codes |
| [screens.md](./screens.md) | Screen-by-screen specs — layout, components, data flow, user interactions |
| [data-models.md](./data-models.md) | TypeScript interfaces for all API types — copy to `src/types/eval.ts` |
| [environment-config.md](./environment-config.md) | Environment variables, Vite config, per-env `.env` files, proxy setup |

## Quick Start

1. Read [environment-config.md](./environment-config.md) → set up `.env.development`
2. Read [auth-flow.md](./auth-flow.md) → implement login page + auth context
3. Copy types from [data-models.md](./data-models.md) → `src/types/eval.ts`
4. Build API client using [api-reference.md](./api-reference.md)
5. Build screens per [screens.md](./screens.md)

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Routing | React Router DOM v7 |
| Styling | Tailwind CSS v4 (dark mode via `dark:` variants) |
| HTTP | Fetch (thin wrapper) |
| Auth | `amazon-cognito-identity-js` or `@aws-sdk/client-cognito-identity-provider` |
| Package Manager | pnpm |

---

## Getting Started Prompt

> **Use this prompt to start a new Claude Code session in the `milos-club-eval-fe` repo:**

```
Build the Milos Club Eval Platform frontend — an internal React SPA for AI agent evaluation and quality assurance.

## Context

This app interfaces with a backend API (AWS API Gateway + Lambda) that provides 28 endpoints under `/api/eval/`. All endpoints require authentication via a dedicated AWS Cognito Eval User Pool (separate from the main app). The backend is already deployed to dev, staging, and production.

## Read these docs FIRST (in order)

All documentation is in `/docs/`:

1. `docs/environment-config.md` — Environment variables, `.env` files, Vite proxy config
2. `docs/auth-flow.md` — Cognito auth architecture, login flow, token management, React patterns
3. `docs/data-models.md` — TypeScript interfaces for all API types (copy to `src/types/eval.ts`)
4. `docs/api-reference.md` — All 28 API endpoints with request/response shapes
5. `docs/screens.md` — Screen-by-screen specs, layout, components, interactions

## Implementation Order

### Phase 1: Foundation
1. Set up environment config (`.env.development` from `docs/environment-config.md`)
2. Install `amazon-cognito-identity-js` for auth
3. Create TypeScript types from `docs/data-models.md` → `src/types/eval.ts`
4. Build auth layer: `src/auth/` (Cognito client, AuthContext, AuthProvider, useAuth hook)
5. Build API client: `src/api/evalApi.ts` (fetch wrapper with token injection + 401 refresh)
6. Build Login page (`/login`) — email + password, error handling
7. Build protected route wrapper and app layout (sidebar nav + header with logout)

### Phase 2: Core Screens
8. Dashboard (`/`) — summary cards, recent runs table, quick actions
9. Runs List (`/runs`) — paginated table with filters, "New Run" button
10. Run Detail (`/runs/:runId`) — progress polling, executions table, metrics, cancel
11. Execution Detail (`/runs/:runId/executions/:executionId`) — results, trace viewer, human eval form

### Phase 3: Scenarios & UAT
12. Scenario Library (`/scenarios`) — filterable table, export button
13. UAT Session (`/uat`) — agent selector, chat interface, evaluate per turn, reset

### Phase 4: Quality Management
14. Baselines (`/baselines`) — table, create form/modal
15. Regression Candidates (`/regressions`) — list, detail, status update, YAML export

### Phase 5: Admin
16. Admin (`/admin`) — rubrics tab, testers tab

## Key Constraints
- React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + React Router v7 + pnpm
- Dark mode support via Tailwind `dark:` variants (system preference)
- Desktop-focused internal tool (responsive but not mobile-first)
- No sign-up page — users are admin-created only
- UAT prompt can take up to 90 seconds — must show loading state
- Poll run progress every 3 seconds while RUNNING
- Status badges: PASS=green, FAIL=red, ERROR=orange, PENDING=gray, RUNNING=blue, CANCELLED=yellow
- All API responses are wrapped in `{ data: T }` — unwrap in the API client layer
```
