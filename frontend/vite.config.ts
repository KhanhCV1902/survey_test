import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true, // auto-increment nếu bị chiếm
    open: true,        // tự động mở browser
    proxy: {
      '/api': {
        target: 'https://szop7nlgeg.execute-api.ap-northeast-1.amazonaws.com',
        changeOrigin: true,
        rewrite: (path) => `/stag${path}`,
      },
    },
  },
})
