import {createElement} from 'react'
import {renderToString} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {Legal} from '../src/components/Legal'

const renderLegal = (kind: 'privacy' | 'terms') => renderToString(createElement(Legal, {kind}))

describe('legal document navigation and disclosure', () => {
  it('gives privacy the shared crawlable navigation and footer', () => {
    const html = renderLegal('privacy')
    expect(html).toContain('<header')
    expect(html).toContain('<footer')
    expect(html).toContain('href="/services"')
    expect(html).toContain('href="/terms"')
  })

  it('gives terms the same published-page links', () => {
    const html = renderLegal('terms')
    expect(html).toContain('<header')
    expect(html).toContain('<footer')
    expect(html).toContain('href="/pricing"')
    expect(html).toContain('href="/privacy"')
  })

  it('discloses the bounded idempotency cache without inventing a retention period', () => {
    const html = renderLegal('privacy')
    expect(html).toContain('Idempotency-Key')
    expect(html).toContain('10 minutes')
    expect(html).toContain('not analytics logs or a durable database')
    expect(html).toContain('does not set cookies')
    expect(html).toContain('Draft pending counsel review')
    expect(html).not.toContain('24 months')
  })
})
