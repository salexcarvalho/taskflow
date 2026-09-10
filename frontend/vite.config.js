import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8090',
        changeOrigin: true
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.js', './src/test/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    exclude: ['node_modules/**', 'dist/**', 'e2e/**'],
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: './coverage',
      exclude: [
        'node_modules/**',
        'dist/**',
        'e2e/**',
        'src/__tests__/**',
        'src/test/**',
        '*.config.*',
        'src/main.jsx',
      ],
      // Coverage gate (P1.4). Baseline medido em 2026-05-22:
      // 17.2% statements / 18.19% lines / 9.16% functions / 11.21% branches.
      // Thresholds fixados ligeiramente abaixo do baseline para evitar
      // regressao. Subir conforme P2.10 (testes de BillingPage, Focus,
      // Permissions, etc.) for entregue.
      thresholds: {
        statements: 15,
        lines: 15,
        functions: 8,
        branches: 10,
      },
    },
  },
})
