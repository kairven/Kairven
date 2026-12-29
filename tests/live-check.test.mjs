/**
 * Production verification, unit-tested.
 *
 * The deploy job's last step is only as good as this logic: if it passes when
 * the upload silently failed, the workflow is decorative. Each case below is a
 * real failure mode, not a hypothetical.
 */

import {describe, expect, it} from 'vitest'
import {
  assessLive,
  decodeCfEmail,
  isSettled,
  normaliseServed,
  readBuildStamp,
  readContactEmail,
} from '../scripts/live-assessment.mjs'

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

/** Encode an address the way Cloudflare's Email Obfuscation does. */
const obfuscate = (address, key = 0x2a) =>
  key.toString(16).padStart(2, '0') +
  [...address].map((ch) => (ch.charCodeAt(0) ^ key).toString(16).padStart(2, '0')).join('')

describe('assessLive', () => {
  it('passes a healthy deploy', () => {
    const result = assessLive(healthy)
    expect(result.ok).toBe(true)
    expect(result.stamp).toBe('2f649af')
  })

  it('fails when the API route did not receive the request (GET returns 200 HTML)', () => {
    const result = assessLive({...healthy, endpointStatus: 200})
    expect(result.ok).toBe(false)
    expect(failed(result)).toContain('API route is live (GET must be 405)')
    expect(result.checks.find((c) => !c.ok)?.detail).toMatch(/Worker entry did not/)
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
  /**
   * A rolling deploy must not be judged on the previous release. The verifier
   * retries until the edge serves *this* commit, and gives up only when it has
   * exhausted its attempts.
   */
  describe('isSettled', () => {
    const doc = (sha) => `<meta name="kairven-build" content="${sha}">`

    it('waits while an older build is still being served', () => {
      expect(isSettled({status: 200, html: doc('2f649af'), expectedSha: '1310ca6'})).toBe(false)
    })

    it('settles on the commit it is waiting for', () => {
      expect(isSettled({status: 200, html: doc('1310ca6'), expectedSha: '1310ca6abc123'})).toBe(true)
    })

    it('accepts any real build when no commit is specified', () => {
      expect(isSettled({status: 200, html: doc('2f649af')})).toBe(true)
    })

    it('never settles on dev, a 404 or a non-200', () => {
      expect(isSettled({status: 200, html: doc('dev')})).toBe(false)
      expect(isSettled({status: 200, html: '<html></html>'})).toBe(false)
      expect(isSettled({status: 404, html: doc('1310ca6')})).toBe(false)
      expect(isSettled({status: 0, html: ''})).toBe(false)
    })
  })

  /**
   * Route parity is the point of the cutover: ten published URLs, not three.
   * A dropped route served by the SPA fallback still answers 200 with the shell,
   * which is why the smoke suite renders each page — but a *missing* route (404)
   * must fail the deploy, and this is where that is caught.
   */
  describe('published routes', () => {
    it('passes when every route answers 200', () => {
      const result = assessLive({
        ...healthy,
        routes: [
          {path: '/services', status: 200},
          {path: '/work', status: 200},
        ],
      })
      expect(result.ok).toBe(true)
      expect(result.checks.find((c) => c.label === 'every published route responds 200')?.detail).toBe('2 routes')
    })

    it('fails and names the routes that do not', () => {
      const result = assessLive({
        ...healthy,
        routes: [
          {path: '/services', status: 200},
          {path: '/pricing', status: 404},
          {path: '/work', status: 500},
        ],
      })
      expect(result.ok).toBe(false)
      expect(result.checks.find((c) => c.label === 'every published route responds 200')?.detail).toBe(
        '/pricing → 404, /work → 500',
      )
    })

    it('says nothing when no routes were probed', () => {
      const result = assessLive({...healthy})
      expect(result.checks.some((c) => c.label === 'every published route responds 200')).toBe(false)
    })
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

  it('decodes an obsolete-email-protection link instead of reporting no address', () => {
    // The zone has Email Obfuscation on, so served HTML never carries `mailto:`
    // — it carries a /cdn-cgi/l/email-protection#<hex> link. Comparing the decoded
    // form is what stops a good deploy failing on a zone setting.
    const served = `<a href="/cdn-cgi/l/email-protection#${obfuscate('sameer@kairvenhq.com')}">[email&#160;protected]</a>`
    expect(readContactEmail(served)).toBe('sameer@kairvenhq.com')
  })

  it('decodes the hex payload itself, and refuses malformed input', () => {
    expect(decodeCfEmail(obfuscate('sameer@kairvenhq.com'))).toBe('sameer@kairvenhq.com')
    expect(decodeCfEmail('')).toBe('')
    expect(decodeCfEmail('zz')).toBe('')
    expect(decodeCfEmail('abc')).toBe('')          // odd length
    expect(decodeCfEmail(undefined)).toBe('')
  })

  it('normalises a document that carries both forms', () => {
    const html =
      `<a href="/cdn-cgi/l/email-protection#${obfuscate('sameer@kairvenhq.com')}">[email&#160;protected]</a>` +
      `<p>or write to [email&#160;protected]</p>`
    expect(normaliseServed(html)).toBe(
      'sameer@kairvenhq.com<p>or write to </p>',
    )
  })

  it('passes a deploy whose served address is obfuscated but correct', () => {
    const served =
      `<meta name="kairven-build" content="2f649af">` +
      `<a href="/cdn-cgi/l/email-protection#${obfuscate('sameer@kairvenhq.com')}">mail</a>`
    expect(assessLive({...healthy, html: served}).ok).toBe(true)
  })
})

describe('the two switches outside the repository', () => {
  it('warns, but does not fail, when an unknown path serves the homepage', () => {
    // 200 on a path that cannot exist is an unbounded duplicate of the best page on
    // the site. The fix is a Pages dashboard switch, so this cannot be a red job by
    // default — but it must never be silent either.
    const result = assessLive({...healthy, unknownPath: {status: 200, bytes: 120349}})
    const check = result.checks.find((c) => c.label === 'unknown paths are a real 404')
    expect(check?.ok).toBe(false)
    expect(check?.severity).toBe('warn')
    expect(check?.detail).toMatch(/Not found handling → None/)
    expect(result.ok).toBe(true)
  })

  it('can be made blocking once the switch is flipped', () => {
    const result = assessLive({...healthy, unknownPath: {status: 200}, strict404: true})
    expect(result.ok).toBe(false)
    expect(failed(result)).toContain('unknown paths are a real 404')
  })

  it('passes when unknown paths are a real 404', () => {
    const result = assessLive({...healthy, unknownPath: {status: 404}})
    expect(result.ok).toBe(true)
    expect(result.checks.find((c) => c.label === 'unknown paths are a real 404')?.ok).toBe(true)
  })

  it('fails when www serves a duplicate document instead of redirecting', () => {
    const result = assessLive({...healthy, www: {status: 200, location: '', path: '/services'}})
    expect(result.ok).toBe(false)
    expect(failed(result).join(' ')).toMatch(/www redirects/)
  })

  it('fails when the redirect drops the path', () => {
    const result = assessLive({
      ...healthy,
      www: {status: 301, location: 'https://kairvenhq.com/', path: '/services'},
    })
    expect(result.ok).toBe(false)
    expect(result.checks.find((c) => !c.ok)?.detail).toMatch(/path was dropped/)
  })

  it('passes a 301 that keeps the path', () => {
    const result = assessLive({
      ...healthy,
      www: {status: 301, location: 'https://kairvenhq.com/services', path: '/services'},
    })
    expect(result.ok).toBe(true)
  })

  it('says nothing when the probes were not run', () => {
    const result = assessLive({...healthy})
    expect(result.checks.some((c) => /unknown paths|www redirects/.test(c.label))).toBe(false)
  })
})
