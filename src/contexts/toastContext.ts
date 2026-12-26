import { createContext } from 'react'

export interface ToastContextValue {
  toast: (type: 'success' | 'error' | 'info', message: string) => void
}

export const ToastContext = createContext<ToastContextValue | undefined>(
  undefined,
)
