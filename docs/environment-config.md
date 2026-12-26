# Environment Configuration

This guide covers environment setup for the Milos Pet Club Eval Frontend — a React 19 + TypeScript + Vite 8 application that connects to the Eval API (API Gateway + Lambda) and Cognito for authentication.

---

## Table of Contents

1. [Environments Overview](#environments-overview)
2. [Required Environment Variables](#required-environment-variables)
3. [Environment Files](#environment-files)
4. [Accessing Environment Variables in Code](#accessing-environment-variables-in-code)
5. [Vite Proxy Configuration for Local Development](#vite-proxy-configuration-for-local-development)
6. [CORS Considerations](#cors-considerations)
7. [Build and Deploy Commands](#build-and-deploy-commands)
8. [Admin User Credentials](#admin-user-credentials)
9. [Notes and Gotchas](#notes-and-gotchas)

---

## Environments Overview

There are three environments, each with its own API Gateway deployment and Cognito user pool:

| Environment | API Base URL | Eval User Pool ID | Eval Client ID | Region |
|---|---|---|---|---|
| Development | `https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod` | `us-east-2_lk7DY7zut` | `3l6fv8ib4p1mm8jfg14bgcni2o` | `us-east-2` |
| Staging | `https://tj4d78wz0m.execute-api.us-east-2.amazonaws.com/prod` | `us-east-2_Tb7WbSLyn` | `31egaro0m378teapvp5hqp62i0` | `us-east-2` |
| Production | `https://04yx2tbpsl.execute-api.us-east-2.amazonaws.com/prod` | `us-east-2_IBtl5YD7W` | `74cj5m5dv5j5fe1npoo0512i05` | `us-east-2` |

All eval API routes are served under the `/api/eval/` path, so the full URL pattern is:

```
{API_BASE_URL}/api/eval/{resource}
```

For example, to list eval scenarios against the development API:

```
https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod/api/eval/scenarios
```

---

## Required Environment Variables

Vite requires all custom environment variables to use the `VITE_` prefix. The following four variables must be set for the application to function:

| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | API Gateway base URL (including the `/prod` stage) | `https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod` |
| `VITE_COGNITO_USER_POOL_ID` | Cognito User Pool ID for the eval user pool | `us-east-2_lk7DY7zut` |
| `VITE_COGNITO_CLIENT_ID` | Cognito App Client ID for the eval app | `3l6fv8ib4p1mm8jfg14bgcni2o` |
| `VITE_COGNITO_REGION` | AWS region where Cognito and the API are deployed | `us-east-2` |

---

## Environment Files

Vite loads environment files automatically based on the mode. Create the following files in the project root (next to `package.json`). These files should **not** be committed to version control — add them to `.gitignore`.

### `.env.development`

Used when running `pnpm dev` or building with `--mode development`.

```env
# Development environment
VITE_API_BASE_URL=https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod
VITE_COGNITO_USER_POOL_ID=us-east-2_lk7DY7zut
VITE_COGNITO_CLIENT_ID=3l6fv8ib4p1mm8jfg14bgcni2o
VITE_COGNITO_REGION=us-east-2
```

### `.env.staging`

Used when building with `--mode staging`.

```env
# Staging environment
VITE_API_BASE_URL=https://tj4d78wz0m.execute-api.us-east-2.amazonaws.com/prod
VITE_COGNITO_USER_POOL_ID=us-east-2_Tb7WbSLyn
VITE_COGNITO_CLIENT_ID=31egaro0m378teapvp5hqp62i0
VITE_COGNITO_REGION=us-east-2
```

### `.env.production`

Used when building with `--mode production` (the default for `pnpm build`).

```env
# Production environment
VITE_API_BASE_URL=https://04yx2tbpsl.execute-api.us-east-2.amazonaws.com/prod
VITE_COGNITO_USER_POOL_ID=us-east-2_IBtl5YD7W
VITE_COGNITO_CLIENT_ID=74cj5m5dv5j5fe1npoo0512i05
VITE_COGNITO_REGION=us-east-2
```

### `.env.local` (optional)

For personal overrides that should never be committed. Vite loads `.env.local` on top of the mode-specific file. Useful for pointing at a different API during debugging:

```env
# Override API URL to point at a local mock or different deployment
VITE_API_BASE_URL=http://localhost:3001
```

### Vite env file loading order

Vite loads env files in this priority (later files override earlier ones):

1. `.env` — always loaded
2. `.env.local` — always loaded, git-ignored
3. `.env.[mode]` — loaded for the specified mode
4. `.env.[mode].local` — loaded for the specified mode, git-ignored

---

## Accessing Environment Variables in Code

In any `.ts` or `.tsx` file, access the variables through `import.meta.env`:

```typescript
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID;
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
const region = import.meta.env.VITE_COGNITO_REGION;
```

For type safety, declare the variables in a `src/vite-env.d.ts` file (or extend it if one already exists):

```typescript
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_COGNITO_USER_POOL_ID: string;
  readonly VITE_COGNITO_CLIENT_ID: string;
  readonly VITE_COGNITO_REGION: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

A centralized config module is recommended to avoid scattering `import.meta.env` calls throughout the codebase:

```typescript
// src/config.ts
export const config = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  cognito: {
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
    clientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
    region: import.meta.env.VITE_COGNITO_REGION,
  },
} as const;
```

Then import from `config.ts` wherever needed:

```typescript
import { config } from '@/config';

const response = await fetch(`${config.apiBaseUrl}/api/eval/scenarios`);
```

---

## Vite Proxy Configuration for Local Development

During local development (`pnpm dev`), API requests from the browser to a different origin (the API Gateway URL) will be blocked by CORS unless a proxy is configured. The recommended approach is to proxy `/api` requests through Vite's dev server.

Add the following to `vite.config.ts`:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod',
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
```

When using the proxy, the frontend code should send requests to the **relative** path `/api/eval/{resource}` instead of the full API Gateway URL. This means your API client needs to detect local dev mode:

```typescript
// src/api/client.ts
function getApiUrl(path: string): string {
  if (import.meta.env.DEV) {
    // In local dev, use relative paths so Vite proxy handles them
    return path;
  }
  // In built/deployed mode, use the full API base URL
  return `${import.meta.env.VITE_API_BASE_URL}${path}`;
}

// Usage:
const response = await fetch(getApiUrl('/api/eval/scenarios'));
```

Alternatively, if you always want to use the full URL and skip the proxy, ensure the API Gateway CORS configuration allows `http://localhost:5173` (or whatever port Vite uses) as an allowed origin during development.

---

## CORS Considerations

### API Gateway CORS

The backend API Gateway deployments have CORS configured to allow requests from known frontend origins. For deployed environments (where the frontend is served from a known domain), CORS headers are returned by API Gateway automatically.

### Local Development

For local development, you have two options:

1. **Use the Vite proxy (recommended):** Configure the proxy as described above. Requests from the browser go to `localhost`, so CORS is not involved. The Vite dev server forwards them to API Gateway server-side.

2. **Allow localhost in CORS:** If the API Gateway CORS configuration includes `http://localhost:5173` as an allowed origin, you can call the API directly without a proxy. This requires backend configuration changes and is less portable.

### Common CORS errors

If you see errors like `Access to fetch has been blocked by CORS policy`, check:

- The Vite proxy is configured and you are using relative paths in dev mode
- The `changeOrigin: true` option is set in the proxy config
- The request URL does not accidentally double up the path (e.g., `/prod/prod/api/eval/...`)

---

## Build and Deploy Commands

All commands use **pnpm** as the package manager.

### Local Development

```bash
# Start the dev server (uses .env.development by default)
pnpm dev
```

The dev server runs on `http://localhost:5173` by default.

### Build for Development

```bash
pnpm build --mode development
```

### Build for Staging

```bash
pnpm build --mode staging
```

### Build for Production

```bash
# --mode production is the default for `build`
pnpm build
```

### Preview a Build Locally

```bash
# Build first, then preview
pnpm build --mode development
pnpm preview
```

### Type Checking

```bash
pnpm tsc --noEmit
```

### Linting

```bash
pnpm lint
```

---

## Admin User Credentials

Each environment has a pre-created admin user for internal/ops access:

| Environment | Email |
|---|---|
| Development | `admin@milos-eval.internal` |
| Staging | `admin@milos-eval.internal` |
| Production | `admin@milos-eval.internal` |

These are internal accounts used for administrative access to the eval platform. They are not end-user accounts. Contact the team for the current password, or reset it via the AWS Console or CLI:

```bash
# Reset password for the dev eval admin user
aws cognito-idp admin-set-user-password \
  --user-pool-id us-east-2_lk7DY7zut \
  --username "admin@milos-eval.internal" \
  --password "NEW_PASSWORD_HERE" \
  --permanent \
  --profile aws-milos-pet-club \
  --region us-east-2
```

---

## Notes and Gotchas

### The `/prod` stage in the API URL

All three API Gateway URLs contain `/prod` as the stage name (e.g., `.../prod/api/eval/...`). This is the **API Gateway stage name**, which defaults to `prod` in CDK deployments. It is **not** related to the environment (development, staging, or production). All environments use the `/prod` stage — this is expected and correct.

Do not strip `/prod` from the URL or try to change it per environment. It is part of the base URL for all environments.

### Environment variable availability

- Vite environment variables are **statically replaced at build time**. They are not available at runtime from `process.env`. Always use `import.meta.env.VITE_*`.
- Only variables prefixed with `VITE_` are exposed to the client. Any env var without the prefix (e.g., `AWS_SECRET_KEY`) is **not** included in the bundle — this is a security feature.
- After changing `.env` files, you must **restart the dev server** for changes to take effect.

### Environment detection in code

Vite provides built-in variables for detecting the current mode:

```typescript
import.meta.env.MODE    // 'development' | 'staging' | 'production'
import.meta.env.DEV     // true in development mode
import.meta.env.PROD    // true in production mode (also true for staging builds using --mode production)
```

For distinguishing staging from production when both use `PROD === true`, rely on the `MODE` variable or on the `VITE_API_BASE_URL` value.

### Do not commit `.env` files

Add the following to `.gitignore`:

```
.env
.env.local
.env.development
.env.staging
.env.production
.env.*.local
```

The `.env.example` file (without real values) can be committed as a reference:

```env
# .env.example — Copy to .env.development and fill in values
VITE_API_BASE_URL=
VITE_COGNITO_USER_POOL_ID=
VITE_COGNITO_CLIENT_ID=
VITE_COGNITO_REGION=us-east-2
```
