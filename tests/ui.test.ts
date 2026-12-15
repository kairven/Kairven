/**
 * Tests for the small formatting primitives where a subtle bug is invisible in
 * review but obvious on screen — Indian digit grouping, for instance: a price
 * rendered as ₹1,180,000 instead of ₹1,18,000 looks wrong to every Indian buyer.
 */

import {describe, expect, it} from 'vitest'
import {formatMetric} from '../src/components/ui/CountUpValue'

describe('formatMetric', () => {
  it('groups digits the Indian way', () => {
    expect(formatMetric(118000)).toBe('1,18,000')
    expect(formatMetric(24000)).toBe('24,000')
    expect(formatMetric(1420)).toBe('1,420')
  })

  it('applies prefix, suffix and decimals', () => {
    expect(formatMetric(60, '<', 's')).toBe('<60s')
    expect(formatMetric(24, '', '/7')).toBe('24/7')
    expect(formatMetric(4.6, '', '×', 1)).toBe('4.6×')
    expect(formatMetric(38, '', 's')).toBe('38s')
  })

  it('never renders a bare float for an integer metric', () => {
    expect(formatMetric(3)).toBe('3')
    expect(formatMetric(1)).toBe('1')
  })
})
