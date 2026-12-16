/**
 * Canonical-host redirect.
 *
 * The failure this prevents is subtle: a redirect that drops the path sends
 * every deep link to the homepage, which is indistinguishable from working if
 * you only test the root. So every case below asserts the *whole* URL, and the
 * method-preservation cases exist because a 301 on the lead form's POST would
 * silently discard an enquiry.
 */
import {describe, expect, it} from 'vitest'
import {CANONICAL_HOST, redirectFor, wwwRedirect} from '../server/www'

const www = (path: string, search = '') => new Request(`https://www.${CANONICAL_HOST}${path}${search}`)

describe('wwwRedirect', () => {
  it('sends the www host to the apex', () => {
    expect(wwwRedirect(`https://www.${CANONICAL_HOST}/`)).toEqual({
      location: `https://${CANONICAL_HOST}/`,
      status: 301,
    })
  })

  it('keeps the path — the whole point', () => {
    expect(wwwRedirect(`https://www.${CANONICAL_HOST}/services`)?.location).toBe(
      `https://${CANONICAL_HOST}/services`,
    )
    expect(wwwRedirect(`https://www.${CANONICAL_HOST}/work/meridian-dental`)?.location).toBe(
      `https://${CANONICAL_HOST}/work/meridian-dental`,
    )
  })

  it('keeps the query string and the fragment', () => {
    expect(wwwRedirect(`https://www.${CANONICAL_HOST}/pricing?plan=signal&utm=li`)?.location).toBe(
      `https://${CANONICAL_HOST}/pricing?plan=signal&utm=li`,
    )
    expect(wwwRedirect(`https://www.${CANONICAL_HOST}/faq#cost`)?.location).toBe(
      `https://${CANONICAL_HOST}/faq#cost`,
    )
  })

  it('passes the apex through — returning a redirect here loops the site', () => {
    expect(wwwRedirect(`https://${CANONICAL_HOST}/`)).toBeNull()
    expect(wwwRedirect(`https://${CANONICAL_HOST}/services`)).toBeNull()
  })

  it('passes anything that is not our www host through', () => {
    expect(wwwRedirect('https://kairven.pages.dev/')).toBeNull()
    expect(wwwRedirect('https://www.notkairven.com/')).toBeNull()
    expect(wwwRedirect('http://localhost:5173/services')).toBeNull()
  })

  it('ignores case and a stray port, and forces https', () => {
    expect(wwwRedirect(`HTTP://WWW.${CANONICAL_HOST.toUpperCase()}:80/services`)?.location).toBe(
      `https://${CANONICAL_HOST}/services`,
    )
  })

  it('does not match a host that merely ends with the canonical name', () => {
    expect(wwwRedirect('https://www.kairvenhq.com.evil.test/')).toBeNull()
  })
})

describe('redirectFor', () => {
  it('answers 301 for a GET, which is what crawlers consolidate on', () => {
    expect(redirectFor(www('/about'))?.status).toBe(301)
    expect(redirectFor(new Request(`https://www.${CANONICAL_HOST}/`, {method: 'HEAD'}))?.status).toBe(301)
  })

  it('answers 308 for a POST, so the form does not lose its body', () => {
    const post = new Request(`https://www.${CANONICAL_HOST}/api/route-to-whatsapp`, {
      method: 'POST',
      body: JSON.stringify({name: 'Sameer'}),
      headers: {'content-type': 'application/json'},
    })
    expect(redirectFor(post)).toEqual({
      location: `https://${CANONICAL_HOST}/api/route-to-whatsapp`,
      status: 308,
    })
  })

  it('returns null on the canonical host for every method', () => {
    expect(redirectFor(new Request(`https://${CANONICAL_HOST}/api/route-to-whatsapp`, {method: 'POST'}))).toBeNull()
  })
})
