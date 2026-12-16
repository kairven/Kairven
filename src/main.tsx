import {StrictMode} from 'react'
import {createRoot, hydrateRoot} from 'react-dom/client'

// Self-hosted fonts (public/fonts), latin subset only — declared in
// styles/fonts.css and preloaded from index.html. No Google Fonts CDN hop.

// Single GSAP plugin registration point — must run before any component tween.
import '@/lib/gsap.config'
import './styles/fonts.css'
import './styles/global.css'

import App from './App'

const container = document.getElementById('root')!

/**
 * Hydrate when the document arrived prerendered, render when it did not.
 *
 * `scripts/prerender.mjs` writes the real markup for each route into
 * `dist/<route>/index.html`, so on a production page load this element is
 * already full. Calling createRoot on it would throw the markup away and
 * re-render from scratch — the content would flicker out and back, and the
 * expensive part (having a document a crawler can read) would be undone in the
 * browser for no reason.
 *
 * The dev server and the smoke harness mount into an empty #root, so both
 * branches are in real use.
 */
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

if (container.hasChildNodes()) {
  hydrateRoot(container, app)
} else {
  createRoot(container).render(app)
}
