import {fileURLToPath, URL} from 'node:url'
import {defineConfig} from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // `.mjs` is here for the plain-ESM production-verification module, which has
    // no TypeScript source of its own (it runs in CI without a build step).
    include: ['tests/**/*.test.ts', 'tests/**/*.test.mjs'],
    reporters: ['default'],
  },
})
