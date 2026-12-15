import {fileURLToPath, URL} from 'node:url'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {auditEndpoint} from './vite.audit-plugin'
import {schemaPlugin} from './vite.schema-plugin'
import {htmlTokens} from './vite.html-plugin'

export default defineConfig({
  // Order matters: htmlTokens rewrites the document, schemaPlugin injects the
  // JSON-LD into the same file. Both are idempotent and independent.
  plugins: [react(), tailwindcss(), htmlTokens(), schemaPlugin(), auditEndpoint()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    // Vite's host check exists to stop DNS-rebinding attacks against a dev
    // server. It is disabled here because the preview runs behind a proxied
    // sandbox hostname; production is static files and is unaffected.
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    // Emit a license summary without shipping 120 KB of comments.
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ['gsap', '@gsap/react', 'gsap/ScrollTrigger'],
        },
      },
    },
  },
})
