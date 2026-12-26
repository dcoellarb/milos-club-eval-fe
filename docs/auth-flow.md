# Eval Platform — Authentication Flow

## 1. Architecture Overview

The Eval Platform uses a **dedicated AWS Cognito User Pool** that is completely separate from the main Milos Pet Club user pool and the RAG user pool. This isolation ensures that eval platform credentials cannot access pet-owner APIs and vice versa.

```
┌─────────────────┐         ┌──────────────────────┐         ┌──────────────────┐
│  Eval Frontend   │── JWT ──│  API Gateway          │── λ ───│  Eval Lambdas    │
│  (React SPA)     │         │  /api/eval/**         │         │  28 routes       │
└─────────────────┘         │  EvalCognitoAuthorizer │         └──────────────────┘
        │                    └──────────────────────┘
        │ InitiateAuth                    │
        ▼                                 │ Validates IdToken
┌─────────────────┐                       │ from Eval User Pool
│  Cognito         │───────────────────────┘
│  Eval User Pool  │
│  (no self-signup)│
└─────────────────┘
```

**Key characteristics:**

- **No self-service sign-up.** The pool has `selfSignUpEnabled: false`. Users are created by an admin via CLI.
- **No hosted UI / OAuth redirect flow.** The frontend calls the Cognito API directly using `USER_PASSWORD_AUTH`.
- **IdToken is the bearer token.** API Gateway validates the `IdToken` (not the `AccessToken`) from the eval pool's Cognito authorizer.
- **Admin-managed users** with roles: `eval:admin`, `eval:tester`, `eval:reviewer`.

---

## 2. Environment Configuration

### Cognito Pool Details

| Environment | User Pool ID | Client ID | Region |
|---|---|---|---|
| Development | `us-east-2_lk7DY7zut` | `3l6fv8ib4p1mm8jfg14bgcni2o` | `us-east-2` |
| Staging | `us-east-2_Tb7WbSLyn` | `31egaro0m378teapvp5hqp62i0` | `us-east-2` |
| Production | `us-east-2_IBtl5YD7W` | `74cj5m5dv5j5fe1npoo0512i05` | `us-east-2` |

### Token Validity (configured in CDK)

| Token | Validity |
|---|---|
| IdToken | 24 hours |
| AccessToken | 24 hours |
| RefreshToken | 90 days |

### Environment Variables (`.env` files)

Create per-environment `.env` files. The app should load the correct one based on `VITE_ENV` or `NODE_ENV`.

```bash
# .env.development
VITE_COGNITO_USER_POOL_ID=us-east-2_lk7DY7zut
VITE_COGNITO_CLIENT_ID=3l6fv8ib4p1mm8jfg14bgcni2o
VITE_COGNITO_REGION=us-east-2
VITE_API_BASE_URL=https://dev-api.example.com

# .env.staging
VITE_COGNITO_USER_POOL_ID=us-east-2_Tb7WbSLyn
VITE_COGNITO_CLIENT_ID=31egaro0m378teapvp5hqp62i0
VITE_COGNITO_REGION=us-east-2
VITE_API_BASE_URL=https://staging-api.example.com

# .env.production
VITE_COGNITO_USER_POOL_ID=us-east-2_IBtl5YD7W
VITE_COGNITO_CLIENT_ID=74cj5m5dv5j5fe1npoo0512i05
VITE_COGNITO_REGION=us-east-2
VITE_API_BASE_URL=https://api.example.com
```

### Config Module

```typescript
// src/config/auth.ts

export const authConfig = {
  region: import.meta.env.VITE_COGNITO_REGION,
  userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
  clientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
} as const;

export const apiConfig = {
  baseUrl: import.meta.env.VITE_API_BASE_URL,
  evalPrefix: "/api/eval",
} as const;
```

---

## 3. Login Flow

### Sequence

```
User enters email + password
        │
        ▼
InitiateAuth (USER_PASSWORD_AUTH)
        │
        ├── Success ──────────────► Store tokens (IdToken, AccessToken, RefreshToken)
        │                           Redirect to dashboard
        │
        ├── NEW_PASSWORD_REQUIRED ─► Show "Set New Password" form (rare — see note)
        │                           CompleteNewPasswordChallenge
        │                           Store tokens, redirect
        │
        └── NotAuthorizedException ► Show "Invalid email or password"
```

> **Note on NEW_PASSWORD_REQUIRED:** In our setup, admins create users with `admin-set-user-password --permanent`, which sets the password as permanent and skips the forced-change challenge. The `NEW_PASSWORD_REQUIRED` challenge should rarely occur, but handle it defensively.

### Implementation with `@aws-sdk/client-cognito-identity-provider`

```typescript
// src/services/auth.ts

import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  GlobalSignOutCommand,
  type AuthenticationResultType,
  type InitiateAuthCommandOutput,
} from "@aws-sdk/client-cognito-identity-provider";
import { authConfig } from "../config/auth";

const cognitoClient = new CognitoIdentityProviderClient({
  region: authConfig.region,
});

// ── Token storage keys ────────────────────────────────────────────────
const STORAGE_KEYS = {
  idToken: "eval_id_token",
  accessToken: "eval_access_token",
  refreshToken: "eval_refresh_token",
} as const;

// ── Types ─────────────────────────────────────────────────────────────
export interface AuthTokens {
  idToken: string;
  accessToken: string;
  refreshToken: string;
}

export interface LoginResult {
  success: boolean;
  tokens?: AuthTokens;
  challengeName?: string;
  session?: string;
  error?: string;
}

// ── Login ─────────────────────────────────────────────────────────────
export async function login(
  email: string,
  password: string,
): Promise<LoginResult> {
  try {
    const command = new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: authConfig.clientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    });

    const response: InitiateAuthCommandOutput =
      await cognitoClient.send(command);

    // Handle challenge (NEW_PASSWORD_REQUIRED)
    if (response.ChallengeName === "NEW_PASSWORD_REQUIRED") {
      return {
        success: false,
        challengeName: response.ChallengeName,
        session: response.Session,
      };
    }

    // Successful auth
    if (response.AuthenticationResult) {
      const tokens = storeTokens(response.AuthenticationResult);
      return { success: true, tokens };
    }

    return { success: false, error: "Unexpected response from Cognito" };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Authentication failed";
    return { success: false, error: message };
  }
}

// ── Complete NEW_PASSWORD_REQUIRED Challenge ──────────────────────────
export async function completeNewPasswordChallenge(
  email: string,
  newPassword: string,
  session: string,
): Promise<LoginResult> {
  try {
    const command = new RespondToAuthChallengeCommand({
      ClientId: authConfig.clientId,
      ChallengeName: "NEW_PASSWORD_REQUIRED",
      Session: session,
      ChallengeResponses: {
        USERNAME: email,
        NEW_PASSWORD: newPassword,
      },
    });

    const response = await cognitoClient.send(command);

    if (response.AuthenticationResult) {
      const tokens = storeTokens(response.AuthenticationResult);
      return { success: true, tokens };
    }

    return { success: false, error: "Failed to complete password challenge" };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Password change failed";
    return { success: false, error: message };
  }
}

// ── Token Refresh ─────────────────────────────────────────────────────
export async function refreshTokens(): Promise<AuthTokens | null> {
  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);
  if (!refreshToken) return null;

  try {
    const command = new InitiateAuthCommand({
      AuthFlow: "REFRESH_TOKEN_AUTH",
      ClientId: authConfig.clientId,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
      },
    });

    const response = await cognitoClient.send(command);

    if (response.AuthenticationResult) {
      // Note: REFRESH_TOKEN_AUTH does not return a new RefreshToken.
      // Keep the existing one.
      const idToken = response.AuthenticationResult.IdToken!;
      const accessToken = response.AuthenticationResult.AccessToken!;

      localStorage.setItem(STORAGE_KEYS.idToken, idToken);
      localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);

      return {
        idToken,
        accessToken,
        refreshToken, // unchanged
      };
    }

    return null;
  } catch {
    // Refresh token expired or revoked — force re-login
    clearTokens();
    return null;
  }
}

// ── Logout ────────────────────────────────────────────────────────────
export async function logout(): Promise<void> {
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);

  // Optionally revoke server-side (invalidates all sessions for this user)
  if (accessToken) {
    try {
      await cognitoClient.send(
        new GlobalSignOutCommand({ AccessToken: accessToken }),
      );
    } catch {
      // Best-effort — clear local tokens regardless
    }
  }

  clearTokens();
}

// ── Token Helpers ─────────────────────────────────────────────────────
function storeTokens(result: AuthenticationResultType): AuthTokens {
  const tokens: AuthTokens = {
    idToken: result.IdToken!,
    accessToken: result.AccessToken!,
    refreshToken: result.RefreshToken!,
  };

  localStorage.setItem(STORAGE_KEYS.idToken, tokens.idToken);
  localStorage.setItem(STORAGE_KEYS.accessToken, tokens.accessToken);
  localStorage.setItem(STORAGE_KEYS.refreshToken, tokens.refreshToken);

  return tokens;
}

function clearTokens(): void {
  localStorage.removeItem(STORAGE_KEYS.idToken);
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
}

export function getStoredTokens(): AuthTokens | null {
  const idToken = localStorage.getItem(STORAGE_KEYS.idToken);
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);

  if (!idToken || !accessToken || !refreshToken) return null;
  return { idToken, accessToken, refreshToken };
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    // exp is in seconds, Date.now() is in milliseconds
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}
```

---

## 4. Token Storage Strategy

**Recommended: `localStorage`** with the following keys:

| Key | Value | Notes |
|---|---|---|
| `eval_id_token` | Cognito IdToken (JWT) | Sent as `Authorization: Bearer <value>` |
| `eval_access_token` | Cognito AccessToken (JWT) | Used for `GlobalSignOut`; not sent to API |
| `eval_refresh_token` | Cognito RefreshToken (opaque) | Used to get new IdToken/AccessToken |

**Why localStorage over sessionStorage:**
- The eval platform is an internal tool. Users should stay logged in across tabs and browser restarts.
- IdToken validity is 24 hours; refresh token lasts 90 days.

**Security note:** This is an internal admin tool, not a consumer-facing app. `localStorage` is acceptable. If the threat model changes (e.g., the tool is exposed to a wider audience), migrate to `httpOnly` cookies via a backend-for-frontend proxy.

---

## 5. Token Refresh Flow

```
API call returns 401
        │
        ▼
Is refresh token available?
        │
   No ──┤──── Yes
   │         │
   ▼         ▼
Redirect   InitiateAuth (REFRESH_TOKEN_AUTH)
to login         │
            ├── Success → Update stored IdToken + AccessToken
            │              Retry original request
            │
            └── Failure → Clear all tokens
                           Redirect to login
```

The refresh flow happens automatically via the HTTP interceptor (Section 8). Key points:

- `REFRESH_TOKEN_AUTH` returns new `IdToken` and `AccessToken` but **not** a new `RefreshToken`. Keep the existing refresh token.
- If the refresh token is expired (after 90 days) or revoked, the user must log in again.
- Use a mutex/queue to prevent multiple concurrent refresh attempts when several API calls fail simultaneously.

---

## 6. Logout

Two levels of logout:

### Local Logout (always)

Clear all stored tokens and redirect to login. This is fast and sufficient for most cases.

### Server-Side Logout (optional, recommended)

Call `GlobalSignOut` before clearing tokens. This invalidates **all** sessions for the user across all devices. Useful if the user suspects their credentials are compromised.

```typescript
// In a component or hook:
import { logout } from "../services/auth";
import { useNavigate } from "react-router-dom";

function LogoutButton() {
  const navigate = useNavigate();
  const { clearAuth } = useAuth();

  const handleLogout = async () => {
    await logout();  // calls GlobalSignOut + clears localStorage
    clearAuth();     // update React context
    navigate("/login");
  };

  return <button onClick={handleLogout}>Sign Out</button>;
}
```

---

## 7. Auth Context / Provider (React)

```typescript
// src/contexts/AuthContext.tsx

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  login as authLogin,
  logout as authLogout,
  completeNewPasswordChallenge,
  getStoredTokens,
  isTokenExpired,
  refreshTokens,
  type AuthTokens,
  type LoginResult,
} from "../services/auth";

interface User {
  email: string;
  sub: string; // Cognito user ID
}

interface AuthContextValue {
  /** Current user, or null if not authenticated */
  user: User | null;
  /** Current tokens, or null if not authenticated */
  tokens: AuthTokens | null;
  /** True while the initial token check is in progress */
  isLoading: boolean;
  /** True if the user is authenticated */
  isAuthenticated: boolean;
  /** Log in with email + password */
  login: (email: string, password: string) => Promise<LoginResult>;
  /** Complete the NEW_PASSWORD_REQUIRED challenge */
  completeNewPassword: (
    email: string,
    newPassword: string,
    session: string,
  ) => Promise<LoginResult>;
  /** Log out and clear all state */
  logout: () => Promise<void>;
  /** Clear local auth state (used by interceptor on unrecoverable 401) */
  clearAuth: () => void;
  /** Get a valid IdToken, refreshing if needed */
  getValidToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function parseUserFromToken(idToken: string): User | null {
  try {
    const payload = JSON.parse(atob(idToken.split(".")[1]));
    return {
      email: payload.email,
      sub: payload.sub,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // ── Bootstrap: check for existing tokens on mount ──────────────────
  useEffect(() => {
    const stored = getStoredTokens();
    if (stored && !isTokenExpired(stored.idToken)) {
      setTokens(stored);
      setUser(parseUserFromToken(stored.idToken));
    } else if (stored) {
      // IdToken expired — try refresh
      refreshTokens().then((refreshed) => {
        if (refreshed) {
          setTokens(refreshed);
          setUser(parseUserFromToken(refreshed.idToken));
        }
      });
    }
    setIsLoading(false);
  }, []);

  // ── Login ──────────────────────────────────────────────────────────
  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const result = await authLogin(email, password);
      if (result.success && result.tokens) {
        setTokens(result.tokens);
        setUser(parseUserFromToken(result.tokens.idToken));
      }
      return result;
    },
    [],
  );

  // ── Complete New Password Challenge ────────────────────────────────
  const completeNewPassword = useCallback(
    async (
      email: string,
      newPassword: string,
      session: string,
    ): Promise<LoginResult> => {
      const result = await completeNewPasswordChallenge(
        email,
        newPassword,
        session,
      );
      if (result.success && result.tokens) {
        setTokens(result.tokens);
        setUser(parseUserFromToken(result.tokens.idToken));
      }
      return result;
    },
    [],
  );

  // ── Logout ─────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    await authLogout();
    setTokens(null);
    setUser(null);
  }, []);

  // ── Clear auth state (no server call) ──────────────────────────────
  const clearAuth = useCallback(() => {
    setTokens(null);
    setUser(null);
  }, []);

  // ── Get a valid token, refreshing if necessary ─────────────────────
  const getValidToken = useCallback(async (): Promise<string | null> => {
    const current = getStoredTokens();
    if (!current) return null;

    if (!isTokenExpired(current.idToken)) {
      return current.idToken;
    }

    // Token expired — try refresh
    const refreshed = await refreshTokens();
    if (refreshed) {
      setTokens(refreshed);
      setUser(parseUserFromToken(refreshed.idToken));
      return refreshed.idToken;
    }

    // Refresh failed — user must re-login
    clearAuth();
    return null;
  }, [clearAuth]);

  const value: AuthContextValue = {
    user,
    tokens,
    isLoading,
    isAuthenticated: !!tokens,
    login,
    completeNewPassword,
    logout,
    clearAuth,
    getValidToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
```

### Wiring the Provider

```typescript
// src/main.tsx

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
```

---

## 8. Protected Route Guard

```typescript
// src/components/ProtectedRoute.tsx

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

/**
 * Route guard: redirects unauthenticated users to /login.
 * Preserves the original target URL so the user is redirected back
 * after successful login.
 */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    // Show a loading spinner or skeleton while checking stored tokens
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
```

### Route Configuration

```typescript
// src/App.tsx

import { Routes, Route } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LoginPage } from "./pages/LoginPage";
import { SetNewPasswordPage } from "./pages/SetNewPasswordPage";
import { DashboardPage } from "./pages/DashboardPage";
import { RunsPage } from "./pages/RunsPage";
// ... other pages

export function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/set-new-password" element={<SetNewPasswordPage />} />

      {/* Protected routes — all eval platform pages */}
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/runs" element={<RunsPage />} />
        <Route path="/runs/:runId" element={<RunDetailPage />} />
        <Route path="/scenarios" element={<ScenariosPage />} />
        <Route path="/baselines" element={<BaselinesPage />} />
        <Route path="/metrics" element={<MetricsPage />} />
        <Route path="/regression" element={<RegressionPage />} />
        <Route path="/uat" element={<UatPage />} />
        <Route path="/admin/rubrics" element={<RubricsPage />} />
        <Route path="/admin/testers" element={<TestersPage />} />
      </Route>
    </Routes>
  );
}
```

---

## 9. HTTP Interceptor (API Client)

The API client attaches the IdToken to every request and handles 401 responses with automatic token refresh and retry.

```typescript
// src/services/api.ts

import { apiConfig } from "../config/auth";

// ── Types ─────────────────────────────────────────────────────────────
type GetValidTokenFn = () => Promise<string | null>;
type ClearAuthFn = () => void;

let getValidToken: GetValidTokenFn = async () => null;
let clearAuth: ClearAuthFn = () => {};

/**
 * Called once from AuthProvider to inject the token getter and clearAuth.
 * This avoids a circular dependency between the API client and the auth context.
 */
export function initApiClient(
  tokenGetter: GetValidTokenFn,
  authClearer: ClearAuthFn,
): void {
  getValidToken = tokenGetter;
  clearAuth = authClearer;
}

// ── Refresh mutex ─────────────────────────────────────────────────────
// Prevents multiple concurrent refresh attempts when several API calls
// fail with 401 simultaneously.
let refreshPromise: Promise<string | null> | null = null;

async function getTokenWithMutex(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = getValidToken();
  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

// ── Core fetch wrapper ────────────────────────────────────────────────
interface ApiRequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
}

export async function evalFetch(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const url = `${apiConfig.baseUrl}${apiConfig.evalPrefix}${path}`;

  // Get a valid token (refreshes automatically if expired)
  const token = await getTokenWithMutex();
  if (!token) {
    clearAuth();
    throw new Error("Not authenticated");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    ...options.headers,
  };

  const response = await fetch(url, { ...options, headers });

  // Handle 401 — attempt one token refresh and retry
  if (response.status === 401) {
    const newToken = await getTokenWithMutex();
    if (!newToken) {
      clearAuth();
      throw new Error("Session expired. Please log in again.");
    }

    // Retry with refreshed token
    headers.Authorization = `Bearer ${newToken}`;
    const retryResponse = await fetch(url, { ...options, headers });

    if (retryResponse.status === 401) {
      // Second 401 — give up, force re-login
      clearAuth();
      throw new Error("Session expired. Please log in again.");
    }

    return retryResponse;
  }

  return response;
}

// ── Convenience methods ───────────────────────────────────────────────

export async function evalGet<T>(path: string): Promise<T> {
  const response = await evalFetch(path);
  if (!response.ok) {
    throw new ApiError(response.status, await response.text());
  }
  return response.json();
}

export async function evalPost<T>(path: string, body?: unknown): Promise<T> {
  const response = await evalFetch(path, {
    method: "POST",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new ApiError(response.status, await response.text());
  }
  return response.json();
}

export async function evalPut<T>(path: string, body: unknown): Promise<T> {
  const response = await evalFetch(path, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new ApiError(response.status, await response.text());
  }
  return response.json();
}

export async function evalDelete<T>(path: string): Promise<T> {
  const response = await evalFetch(path, { method: "DELETE" });
  if (!response.ok) {
    throw new ApiError(response.status, await response.text());
  }
  return response.json();
}

class ApiError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`API error ${status}: ${body}`);
    this.name = "ApiError";
  }
}
```

### Connecting the API Client to Auth Context

```typescript
// In AuthProvider, add this effect:

import { initApiClient } from "../services/api";

// Inside AuthProvider component body:
useEffect(() => {
  initApiClient(getValidToken, clearAuth);
}, [getValidToken, clearAuth]);
```

### Usage in Components

```typescript
// Example: fetch eval runs
import { evalGet, evalPost } from "../services/api";

// List runs
const runs = await evalGet<EvalRun[]>("/runs");

// Create a run
const newRun = await evalPost<EvalRun>("/runs", {
  scenarioIds: ["scenario-1", "scenario-2"],
  config: { model: "claude-sonnet" },
});

// Get run progress
const progress = await evalGet<RunProgress>(`/runs/${runId}/progress`);

// Cancel a run
await evalDelete(`/runs/${runId}`);
```

---

## 10. Login Page

There is **no sign-up page**. The login page has only email and password fields.

```typescript
// src/pages/LoginPage.tsx

import { useState, type FormEvent } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // For NEW_PASSWORD_REQUIRED challenge (rare)
  const [challengeSession, setChallengeSession] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const { login, completeNewPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = (location.state as { from?: Location })?.from?.pathname || "/";

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const result = await login(email, password);

      if (result.success) {
        navigate(redirectTo, { replace: true });
      } else if (result.challengeName === "NEW_PASSWORD_REQUIRED") {
        setChallengeSession(result.session!);
      } else {
        setError(result.error || "Login failed");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmNewPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await completeNewPassword(
        email,
        newPassword,
        challengeSession!,
      );

      if (result.success) {
        navigate(redirectTo, { replace: true });
      } else {
        setError(result.error || "Password change failed");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── New Password Challenge Form (rare) ─────────────────────────────
  if (challengeSession) {
    return (
      <div className="login-container">
        <h1>Set New Password</h1>
        <p>Your account requires a new password.</p>
        <form onSubmit={handleNewPassword}>
          <input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            required
            minLength={8}
          />
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Setting password..." : "Set Password"}
          </button>
        </form>
      </div>
    );
  }

  // ── Standard Login Form ────────────────────────────────────────────
  return (
    <div className="login-container">
      <h1>Eval Platform</h1>
      <form onSubmit={handleLogin}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          autoFocus
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
```

---

## 11. Full API Route Reference

All routes require `Authorization: Bearer <IdToken>` where the IdToken is from the Eval Cognito User Pool.

### Core (P5a)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/eval/runs` | Create and trigger an eval run |
| `GET` | `/api/eval/runs` | List evaluation runs |
| `GET` | `/api/eval/runs/{runId}` | Run detail with executions |
| `DELETE` | `/api/eval/runs/{runId}` | Cancel a running evaluation |
| `GET` | `/api/eval/runs/{runId}/progress` | Lightweight progress polling |
| `GET` | `/api/eval/runs/{runId}/executions/{executionId}` | Execution detail |
| `GET` | `/api/eval/scenarios` | Scenario library (from YAML) |
| `GET` | `/api/eval/scenarios/export` | Bulk scenario export |

### Write APIs + Baselines + Regression (P5b)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/eval/metrics` | Aggregated metrics |
| `GET` | `/api/eval/baselines` | List quality baselines |
| `POST` | `/api/eval/baselines` | Create/approve baseline |
| `POST` | `/api/eval/human-evaluations` | Submit human evaluation |
| `GET` | `/api/eval/regression-candidates` | List regression candidates |
| `GET` | `/api/eval/regression-candidates/{candidateId}` | Candidate detail |
| `PUT` | `/api/eval/regression-candidates/{candidateId}` | Update/review candidate |
| `POST` | `/api/eval/regression-candidates/{candidateId}/export` | Export as YAML |

### UAT + Admin (P5c)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/eval/uat/sessions` | Initialize UAT session |
| `POST` | `/api/eval/uat/sessions/{sessionId}/prompt` | Send message to planner |
| `GET` | `/api/eval/uat/sessions/{sessionId}/history` | Conversation history |
| `POST` | `/api/eval/uat/sessions/{sessionId}/evaluate` | Submit UAT evaluation |
| `POST` | `/api/eval/uat/sessions/{sessionId}/reset` | Reset scenario state |
| `GET` | `/api/eval/admin/rubrics` | List rubrics |
| `PUT` | `/api/eval/admin/rubrics/{rubricId}` | Update rubric |
| `GET` | `/api/eval/admin/testers` | List testers |
| `POST` | `/api/eval/admin/testers` | Create/invite tester |

---

## 12. Admin: Creating Eval Users (CLI Reference)

Users are created by an admin. There is no sign-up flow in the UI.

```bash
# Create user in the eval pool
aws cognito-idp admin-create-user \
  --user-pool-id us-east-2_lk7DY7zut \
  --username admin@milos-eval.internal \
  --user-attributes Name=email,Value=admin@milos-eval.internal \
  --profile aws-milos-pet-club \
  --region us-east-2

# Set a permanent password (skips NEW_PASSWORD_REQUIRED challenge)
aws cognito-idp admin-set-user-password \
  --user-pool-id us-east-2_lk7DY7zut \
  --username admin@milos-eval.internal \
  --password "SecurePassword123!" \
  --permanent \
  --profile aws-milos-pet-club \
  --region us-east-2
```

Replace `us-east-2_lk7DY7zut` with the appropriate pool ID for staging/production.

---

## 13. Package Dependencies

```bash
npm install @aws-sdk/client-cognito-identity-provider
```

That is the only auth-related dependency. The SDK v3 package is modular, so only the Cognito Identity Provider client is installed (not the entire AWS SDK).

---

## 14. Summary of Key Decisions

| Decision | Rationale |
|---|---|
| `USER_PASSWORD_AUTH` (not SRP) | Simpler for internal tooling; no client-side SRP math. SRP is also enabled on the pool if needed later. |
| `IdToken` as bearer (not AccessToken) | API Gateway Cognito authorizer validates IdToken claims. This is the standard pattern for Cognito + API Gateway. |
| `localStorage` for tokens | Internal tool; 24h IdToken + 90d refresh mean infrequent re-auth. Acceptable risk for admin-only tool. |
| No sign-up page | Pool has `selfSignUpEnabled: false`. Users are managed by admin via CLI. |
| `GlobalSignOut` on logout | Optional but recommended. Invalidates server-side sessions for security. |
| Refresh mutex in API client | Prevents thundering-herd when multiple parallel requests hit 401 simultaneously. |
| Separate auth service + context | Service handles Cognito SDK calls; context manages React state. API client is injected with token getter to avoid circular deps. |
