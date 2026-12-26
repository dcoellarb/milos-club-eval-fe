import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': import.meta.dirname + '/src',
    },
  },
  server: {
    proxy: {
      '/api': {
        target:
          'https://dasxvd54gh.execute-api.us-east-2.amazonaws.com/prod',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
