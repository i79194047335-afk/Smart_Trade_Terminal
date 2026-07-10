import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forward /candles REST requests to the Python backend during dev
      '/candles': 'http://localhost:8000',
      // Forward /ws WebSocket connections to the Python backend during dev
      '/ws': {
        target: 'http://localhost:8000',
        ws: true,
      },
    },
  },
})
