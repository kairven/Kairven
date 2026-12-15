/**
 * Production verification, unit-tested.
 *
 * The deploy job's last step is only as good as this logic: if it passes when
 * the upload silently failed, the workflow is decorative. Each case below is a
 * real failure mode, not a hypothetical.
 */

import {describe, expect, it} from 'vitest'
import {assessLive, readBuildStamp, readContactEmail} from '../scripts/live-assessment.mjs'

const page = (stamp, email = 'sameer@kairvenhq.com') =>
  `<!doctype html><head><meta name="kairven-build" content="${stamp}"></head>` +
  `<body><a href="mailto:${email}">mail</a></body>`

const healthy = {
  status: 200,
  html: page('2f649af'),
  endpointStatus: 405,
  expectedSha: '2f649afbd7edb11821d0658fd5e9cbc674addbc0',
  expectedEmail: 'sameer@kairvenhq.com',
}

const failed = (result) => result.checks.filter((c) => !c.ok).map((c) => c.label)

describe('assessLive', () => {
  it('passes a healthy deploy', () => {
    const result = assessLive(healthy)
    expect(result.ok).toBe(true)
    expect(result.stamp).toBe('2f649af')
  })

  it('fails when the Pages Function did not upload (GET returns 200 HTML)', () => {
    const result = assessLive({...healthy, endpointStatus: 200})
    expect(result.ok).toBe(false)
    expect(failed(result)).toContain('API route is live (GET must be 405)')
    expect(result.checks.find((c) => !c.ok)?.detail).toMatch(/Pages Function did not/)
  })

  it('fails when the edge still serves the previous build', () => {
    const result = assessLive({...healthy, html: page('old1234')})
    expect(result.ok).toBe(false)
    expect(failed(result)).toContain('served build is the commit just deployed')
  })

  it('fails when the document has no build stamp', () => {
    const result = assessLive({...healthy, html: '<html><body>hello</body></html>'})
    expect(result.ok).toBe(false)
    expect(failed(result)).toEqual(
      expect.arrayContaining(['document carries a build stamp', 'served build is the commit just deployed']),
    )
  })

  it('fails when the served document is a different build', () => {
    const result = assessLive({...healthy, html: page('2f649af', 'hello@kairven.com')})
    expect(result.ok).toBe(false)
    expect(failed(result)).toContain('served document matches the build')
  })

  it('fails when the homepage is down', () => {
    expect(assessLive({...healthy, status: 522}).ok).toBe(false)
  })

  it('skips the commit comparison when no SHA is known', () => {
    const result = assessLive({status: 200, html: page('anything'), endpointStatus: 405})
    expect(result.ok).toBe(true)
  })

  it('treats a dev stamp as unpublishable', () => {
    expect(assessLive({...healthy, html: page('dev')}).ok).toBe(false)
  })
})

describe('readers', () => {
  it('reads the stamp regardless of attribute order and casing', () => {
    expect(readBuildStamp('<META content="abc1234" name="kairven-build">')).toBe('abc1234')
  })

  it('returns empty strings rather than throwing on junk', () => {
    expect(readBuildStamp(undefined)).toBe('')
    expect(readContactEmail('<p>no mail</p>')).toBe('')
  })
})
