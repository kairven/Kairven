/**
 * Guards for the two properties that made the diagnostic form unscrollable.
 *
 * jsdom cannot test scrolling: it has no layout, so every element's
 * `scrollHeight` equals its `clientHeight` and a panel that overflows a real
 * viewport looks fine. What *is* testable is the pair of declarations whose
 * absence caused the bug, which is the same shape as the middleware guard in
 * `content.test.ts` — assert the thing that cannot come back, not the symptom.
 *
 * What was wrong, measured on the live site (reported 18 Dec):
 *
 *   1. `max-h-[92svh]` with no `vh` fallback. The declaration is dropped whole by
 *      Safari < 15.4 and by the in-app webviews people open WhatsApp links in. With
 *      no max-height the panel grows past the viewport while Radix holds the body
 *      scroll lock, so nothing scrolls — and the top of the panel, including the
 *      close button, is off-screen.
 *   2. No `data-lenis-prevent`. Lenis runs with `smoothWheel: true`, and its
 *      `onVirtualScroll` calls `preventDefault()` on every wheel event while
 *      `isStopped` — which is exactly the state an open modal puts it in
 *      (`stopScroll()`). The panel never receives a wheel, so desktop scrolling is
 *      dead while touch scrolling is fine.
 */

import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'

const modal = readFileSync('src/components/AuditModal.tsx', 'utf8')
const hero = readFileSync('src/components/Hero.tsx', 'utf8')
const css = readFileSync('src/styles/global.css', 'utf8')

describe('the diagnostic panel scrolls on every engine', () => {
  it('opts the panel out of Lenis, which cancels wheel events while stopped', () => {
    expect(modal).toContain('data-lenis-prevent')
    expect(css).toMatch(/\[data-lenis-prevent\]\s*\{[^}]*overscroll-behavior:\s*contain/)
  })

  it('takes its height from .dialog-panel, never from a bare svh utility', () => {
    // A Tailwind `max-h-[92svh]` cannot carry a fallback: the utility emits one
    // declaration, so on an engine without svh there is no max-height at all.
    expect(modal).not.toMatch(/max-h-\[[^\]]*svh\]/)
    expect(modal).toContain('dialog-panel')
  })

  it('keeps vh in the base rule and upgrades to svh behind @supports', () => {
    // Two declarations in one rule do not survive minification — Lightning CSS
    // keeps only the last, so the fallback has to live in a rule the engine that
    // lacks `svh` never enters. The built stylesheet is asserted in the smoke suite.
    const base = /\.dialog-panel\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(base).toContain('max-height: 92vh;')
    expect(base).not.toContain('svh')
    expect(css).toMatch(/@supports \(max-height: 100svh\)\s*\{\s*\.dialog-panel\s*\{[^}]*max-height: 92svh;/)
  })

  it('gives the hero the same fallback rather than a bare 100svh', () => {
    expect(hero).not.toMatch(/min-h-\[100svh\]/)
    expect(hero).toContain('hero-min-h')
    const base = /\.hero-min-h\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(base).toContain('min-height: 100vh;')
    expect(base).not.toContain('svh')
    expect(css).toMatch(/@supports \(min-height: 100svh\)\s*\{\s*\.hero-min-h\s*\{[^}]*min-height: 100svh;/)
  })

  it('keeps the panel scrollable rather than clipped', () => {
    // overflow-y-auto is what makes the panel scroll once it does receive events;
    // removing it while adding the height rule would leave content unreachable.
    expect(modal).toContain('overflow-y-auto')
  })
})
