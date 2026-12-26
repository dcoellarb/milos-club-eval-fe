import { useState, useEffect, useCallback, type ReactNode } from 'react'
import {
  login as authLogin,
  logout as authLogout,
  completeNewPasswordChallenge,
  getStoredTokens,
  isTokenExpired,
  refreshTokens,
} from '@/services/auth'
import { initApiClient } from '@/services/api'
import { AuthContext } from './authContextDef'

interface User {
  email: string
  sub: string
}

interface AuthTokens {
  idToken: string
  accessToken: string
  refreshToken: string
}

function parseUserFromToken(idToken: string): User | null {
  try {
    const payload = JSON.parse(atob(idToken.split('.')[1]))
    return {
      email: payload.email,
      sub: payload.sub,
    }
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokens] = useState<AuthTokens | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // ── Clear auth state (no server call) ──────────────────────────────
  const clearAuth = useCallback(() => {
    setTokens(null)
    setUser(null)
  }, [])

  // ── Get a valid token, refreshing if necessary ─────────────────────
  const getValidToken = useCallback(async (): Promise<string | null> => {
    const current = getStoredTokens()
    if (!current) return null

    if (!isTokenExpired(current.idToken)) {
      return current.idToken
    }

    const refreshed = await refreshTokens()
    if (refreshed) {
      setTokens(refreshed)
      setUser(parseUserFromToken(refreshed.idToken))
      return refreshed.idToken
    }

    clearAuth()
    return null
  }, [clearAuth])

  // ── Wire API client on mount & when deps change ────────────────────
  useEffect(() => {
    initApiClient(getValidToken, clearAuth)
  }, [getValidToken, clearAuth])

  // ── Bootstrap: check for existing tokens on mount ──────────────────
  useEffect(() => {
    async function bootstrap() {
      const stored = getStoredTokens()
      if (stored && !isTokenExpired(stored.idToken)) {
        setTokens(stored)
        setUser(parseUserFromToken(stored.idToken))
      } else if (stored) {
        const refreshed = await refreshTokens()
        if (refreshed) {
          setTokens(refreshed)
          setUser(parseUserFromToken(refreshed.idToken))
        }
      }
      setIsLoading(false)
    }
    bootstrap()
  }, [])

  // ── Login ──────────────────────────────────────────────────────────
  const login = useCallback(
    async (email: string, password: string) => {
      const result = await authLogin(email, password)
      if (result.success && result.tokens) {
        setTokens(result.tokens)
        setUser(parseUserFromToken(result.tokens.idToken))
      }
      return result
    },
    [],
  )

  // ── Complete New Password Challenge ────────────────────────────────
  const completeNewPassword = useCallback(
    async (email: string, newPassword: string, session: string) => {
      const result = await completeNewPasswordChallenge(
        email,
        newPassword,
        session,
      )
      if (result.success && result.tokens) {
        setTokens(result.tokens)
        setUser(parseUserFromToken(result.tokens.idToken))
      }
      return result
    },
    [],
  )

  // ── Logout ─────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    await authLogout()
    setTokens(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        tokens,
        isLoading,
        isAuthenticated: !!tokens,
        login,
        completeNewPassword,
        logout,
        clearAuth,
        getValidToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
