import {createElement} from 'react'
import {renderToString} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {Footer} from '../src/components/Footer'
import {SOCIAL_PROFILES, SOCIALS} from '../src/data/content'

describe('footer social links', () => {
  it('renders the same confirmed profiles used by Organization.sameAs', () => {
    const html = renderToString(createElement(Footer))

    expect(SOCIAL_PROFILES.map((profile) => profile.url)).toEqual(SOCIALS)
    for (const profile of SOCIAL_PROFILES) {
      expect(html).toContain(`href="${profile.url}"`)
      expect(html).toContain(profile.name)
    }
  })
})
