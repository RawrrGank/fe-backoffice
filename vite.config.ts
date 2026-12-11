import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Leading dot allows every subdomain, so new ngrok URLs work without editing this file
    allowedHosts: ['.ngrok-free.app'],
  },
  preview: {
    allowedHosts: ['.ngrok-free.app'],
  },
})
