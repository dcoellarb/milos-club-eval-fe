import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  GlobalSignOutCommand,
  type AuthenticationResultType,
  type InitiateAuthCommandOutput,
} from '@aws-sdk/client-cognito-identity-provider'
import { config } from '@/config'

const cognitoClient = new CognitoIdentityProviderClient({
  region: config.cognito.region,
})

// ── Token storage keys ───────────────────────────────────────────────

const STORAGE_KEYS = {
  idToken: 'eval_id_token',
  accessToken: 'eval_access_token',
  refreshToken: 'eval_refresh_token',
} as const

// ── Types ────────────────────────────────────────────────────────────

export interface AuthTokens {
  idToken: string
  accessToken: string
  refreshToken: string
}

export interface LoginResult {
  success: boolean
  tokens?: AuthTokens
  challengeName?: string
  session?: string
  error?: string
}

// ── Login ────────────────────────────────────────────────────────────

export async function login(
  email: string,
  password: string,
): Promise<LoginResult> {
  try {
    const command = new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: config.cognito.clientId,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    })

    const response: InitiateAuthCommandOutput =
      await cognitoClient.send(command)

    if (response.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
      return {
        success: false,
        challengeName: response.ChallengeName,
        session: response.Session,
      }
    }

    if (response.AuthenticationResult) {
      const tokens = storeTokens(response.AuthenticationResult)
      return { success: true, tokens }
    }

    return { success: false, error: 'Unexpected response from Cognito' }
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Authentication failed'
    return { success: false, error: message }
  }
}

// ── Complete NEW_PASSWORD_REQUIRED Challenge ─────────────────────────

export async function completeNewPasswordChallenge(
  email: string,
  newPassword: string,
  session: string,
): Promise<LoginResult> {
  try {
    const command = new RespondToAuthChallengeCommand({
      ClientId: config.cognito.clientId,
      ChallengeName: 'NEW_PASSWORD_REQUIRED',
      Session: session,
      ChallengeResponses: {
        USERNAME: email,
        NEW_PASSWORD: newPassword,
      },
    })

    const response = await cognitoClient.send(command)

    if (response.AuthenticationResult) {
      const tokens = storeTokens(response.AuthenticationResult)
      return { success: true, tokens }
    }

    return {
      success: false,
      error: 'Failed to complete password challenge',
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Password change failed'
    return { success: false, error: message }
  }
}

// ── Token Refresh ────────────────────────────────────────────────────

export async function refreshTokens(): Promise<AuthTokens | null> {
  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken)
  if (!refreshToken) return null

  try {
    const command = new InitiateAuthCommand({
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: config.cognito.clientId,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
      },
    })

    const response = await cognitoClient.send(command)

    if (response.AuthenticationResult) {
      const idToken = response.AuthenticationResult.IdToken!
      const accessToken = response.AuthenticationResult.AccessToken!

      localStorage.setItem(STORAGE_KEYS.idToken, idToken)
      localStorage.setItem(STORAGE_KEYS.accessToken, accessToken)

      return { idToken, accessToken, refreshToken }
    }

    return null
  } catch {
    clearTokens()
    return null
  }
}

// ── Logout ───────────────────────────────────────────────────────────

export async function logout(): Promise<void> {
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken)

  if (accessToken) {
    try {
      await cognitoClient.send(
        new GlobalSignOutCommand({ AccessToken: accessToken }),
      )
    } catch {
      // Best-effort — clear local tokens regardless
    }
  }

  clearTokens()
}

// ── Token Helpers ────────────────────────────────────────────────────

function storeTokens(result: AuthenticationResultType): AuthTokens {
  const tokens: AuthTokens = {
    idToken: result.IdToken!,
    accessToken: result.AccessToken!,
    refreshToken: result.RefreshToken!,
  }

  localStorage.setItem(STORAGE_KEYS.idToken, tokens.idToken)
  localStorage.setItem(STORAGE_KEYS.accessToken, tokens.accessToken)
  localStorage.setItem(STORAGE_KEYS.refreshToken, tokens.refreshToken)

  return tokens
}

function clearTokens(): void {
  localStorage.removeItem(STORAGE_KEYS.idToken)
  localStorage.removeItem(STORAGE_KEYS.accessToken)
  localStorage.removeItem(STORAGE_KEYS.refreshToken)
}

export function getStoredTokens(): AuthTokens | null {
  const idToken = localStorage.getItem(STORAGE_KEYS.idToken)
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken)
  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken)

  if (!idToken || !accessToken || !refreshToken) return null
  return { idToken, accessToken, refreshToken }
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return payload.exp * 1000 < Date.now()
  } catch {
    return true
  }
}
