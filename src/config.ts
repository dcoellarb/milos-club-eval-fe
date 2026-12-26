export const config = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  cognito: {
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
    clientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
    region: import.meta.env.VITE_COGNITO_REGION,
  },
  api: {
    evalPrefix: '/api/eval',
  },
} as const
