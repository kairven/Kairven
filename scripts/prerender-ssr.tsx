/**
 * The prerender entry point: the app, rendered without a browser.
 *
 * `scripts/prerender.mjs` bundles this for Node and calls `render()` once per
 * route, with a fresh jsdom `window` in the global scope so that
 * `window.location.pathname` names the route being rendered.
 *
 * Why server-render rather than mount-and-snapshot: a mounted DOM contains what
 * the effects have already done to it — reveal classes, counters mid-tween, a
 * WebGL canvas, roving focus positions. Hydration compares against the *initial*
 * render, so every one of those differences is a mismatch, and React's recovery
 * is to throw the prerendered markup away. `renderToString` produces exactly the
 * tree hydration expects, separators and all, because it is the same renderer
 * React compares against.
 */
import {renderToString} from 'react-dom/server'
import App from '../src/App'

export function render(): string {
  return renderToString(<App />)
}
