import { createContext } from 'react'
import type { LoginResult } from '@/services/auth'

export interface AuthContextValue {
  user: { email: string; sub: string } | null
  tokens: { idToken: string; accessToken: string; refreshToken: string } | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<LoginResult>
  completeNewPassword: (
    email: string,
    newPassword: string,
    session: string,
  ) => Promise<LoginResult>
  logout: () => Promise<void>
  clearAuth: () => void
  getValidToken: () => Promise<string | null>
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
)
