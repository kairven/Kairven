/**
 * Regenerates public/og-image.jpg (1200×630) and public/apple-touch-icon.png
 * from the site's own design tokens and fonts.
 *
 * The social card is the single most-seen image of this site — it is what shows
 * up in WhatsApp forwards, Slack unfurls and search results — so it is generated
 * from the same colours and typefaces as the page rather than hand-drawn in a
 * design tool that nobody can reproduce later.
 *
 * Dependencies are optional and deliberately NOT in package.json: they are a
 * ~10 MB native binary needed once per redesign, not on every install or CI run.
 *
 *   npm i -D @napi-rs/canvas wawoff2
 *   npm run og:image
 */

import {readFileSync, writeFileSync} from 'node:fs'
import {createCanvas, GlobalFonts} from '@napi-rs/canvas'
import wawoff2 from 'wawoff2'

const TOKENS = {
  void: '#050507',
  volt: '#D4FF00',
  gold: '#E2A856',
  ink: '#F5F5F2',
  muted: '#8A8A94',
}

const W = 1200
const H = 630

async function loadFont(woff2Path, family, ttfPath) {
  const ttf = await wawoff2.decompress(readFileSync(woff2Path))
  writeFileSync(ttfPath, ttf)
  GlobalFonts.registerFromPath(ttfPath, family)
}

await loadFont(
  'public/fonts/instrument-sans-latin-wght-normal.woff2',
  'Instrument',
  '/tmp/kairven-instrument.ttf',
)
await loadFont(
  'public/fonts/jetbrains-mono-latin-400-normal.woff2',
  'JetBrains',
  '/tmp/kairven-jetbrains.ttf',
)

const canvas = createCanvas(W, H)
const ctx = canvas.getContext('2d')

ctx.fillStyle = TOKENS.void
ctx.fillRect(0, 0, W, H)

// Volt bloom bottom-right, gold ember top-left — same mood as the hero mesh.
const bloom = ctx.createRadialGradient(W * 0.78, H * 0.86, 20, W * 0.78, H * 0.86, 620)
bloom.addColorStop(0, 'rgba(212,255,0,0.16)')
bloom.addColorStop(0.45, 'rgba(212,255,0,0.045)')
bloom.addColorStop(1, 'rgba(5,5,7,0)')
ctx.fillStyle = bloom
ctx.fillRect(0, 0, W, H)

const ember = ctx.createRadialGradient(W * 0.1, H * 0.05, 10, W * 0.1, H * 0.05, 460)
ember.addColorStop(0, 'rgba(226,168,86,0.10)')
ember.addColorStop(1, 'rgba(5,5,7,0)')
ctx.fillStyle = ember
ctx.fillRect(0, 0, W, H)

// Hairline technical grid, 88px — matches the hero backdrop.
ctx.strokeStyle = 'rgba(255,255,255,0.045)'
ctx.lineWidth = 1
for (let x = 0; x <= W; x += 88) {
  ctx.beginPath()
  ctx.moveTo(x + 0.5, 0)
  ctx.lineTo(x + 0.5, H)
  ctx.stroke()
}
for (let y = 0; y <= H; y += 88) {
  ctx.beginPath()
  ctx.moveTo(0, y + 0.5)
  ctx.lineTo(W, y + 0.5)
  ctx.stroke()
}

const vignette = ctx.createRadialGradient(W * 0.42, H * 0.45, 60, W * 0.42, H * 0.45, 780)
vignette.addColorStop(0, 'rgba(5,5,7,0.55)')
vignette.addColorStop(1, 'rgba(5,5,7,0.18)')
ctx.fillStyle = vignette
ctx.fillRect(0, 0, W, H)

// Logo mark + wordmark.
const logoX = 96
const logoY = 84
ctx.strokeStyle = 'rgba(255,255,255,0.18)'
ctx.lineWidth = 1.5
ctx.beginPath()
ctx.roundRect(logoX + 0.75, logoY + 0.75, 39, 39, 11)
ctx.stroke()
ctx.strokeStyle = TOKENS.volt
ctx.lineWidth = 2.6
ctx.lineCap = 'round'
ctx.beginPath()
ctx.moveTo(logoX + 13, logoY + 12)
ctx.lineTo(logoX + 13, logoY + 28)
ctx.stroke()
ctx.strokeStyle = TOKENS.ink
ctx.beginPath()
ctx.moveTo(logoX + 29, logoY + 12)
ctx.lineTo(logoX + 18, logoY + 21)
ctx.lineTo(logoX + 29, logoY + 30)
ctx.stroke()

ctx.fillStyle = TOKENS.ink
ctx.font = '600 26px Instrument'
ctx.fillText('Kairven', logoX + 56, logoY + 29)

ctx.font = '15px JetBrains'
ctx.fillStyle = 'rgba(226,168,86,0.95)'
ctx.fillText('KANPUR, IN  —  AI FRONT DESK INFRASTRUCTURE', 98, 196)

ctx.fillStyle = TOKENS.ink
ctx.font = '500 84px Instrument'
ctx.fillText('Your front desk', 96, 300)

const headline = ctx.createLinearGradient(96, 330, 700, 420)
headline.addColorStop(0, TOKENS.ink)
headline.addColorStop(1, 'rgba(245,245,242,0.42)')
ctx.fillStyle = headline
ctx.fillText('never sleeps.', 96, 392)

ctx.fillStyle = 'rgba(138,138,148,0.98)'
ctx.font = '25px Instrument'
ctx.fillText('Capture every enquiry. Qualify in under a second.', 98, 452)
ctx.fillText('Book against real availability — at 11:47pm.', 98, 490)

ctx.strokeStyle = 'rgba(255,255,255,0.10)'
ctx.beginPath()
ctx.moveTo(96, 528.5)
ctx.lineTo(1104, 528.5)
ctx.stroke()

ctx.font = '17px JetBrains'
ctx.fillStyle = 'rgba(212,255,0,0.9)'
ctx.fillText('kairvenhq.com', 96, 566)
ctx.fillStyle = 'rgba(138,138,148,0.8)'
ctx.fillText('WHATSAPP  ·  LEAD LEDGER  ·  SEARCH PRESENCE', 96, 596)

ctx.fillStyle = TOKENS.volt
ctx.fillRect(1104 - 56, 84, 56, 3)

// Light dither: kills banding in the near-black gradient on cheap panels.
const frame = ctx.getImageData(0, 0, W, H)
for (let i = 0; i < frame.data.length; i += 4) {
  const n = (Math.random() - 0.5) * 5
  frame.data[i] += n
  frame.data[i + 1] += n
  frame.data[i + 2] += n
}
ctx.putImageData(frame, 0, 0)

const jpeg = await canvas.encode('jpeg', 92)
writeFileSync('public/og-image.jpg', jpeg)
console.log(`og-image.jpg  ${(jpeg.length / 1024).toFixed(1)} KB  ${W}×${H}`)

// --- Apple touch icon: iOS ignores SVG, so this has to be a PNG ------------
const size = 180
const icon = createCanvas(size, size)
const ictx = icon.getContext('2d')
ictx.fillStyle = TOKENS.void
ictx.fillRect(0, 0, size, size)
const s = size / 28
ictx.strokeStyle = 'rgba(255,255,255,0.18)'
ictx.lineWidth = 1.5 * s
ictx.beginPath()
ictx.roundRect(0.75 * s, 0.75 * s, 26.5 * s, 26.5 * s, 7.5 * s)
ictx.stroke()
ictx.strokeStyle = TOKENS.volt
ictx.lineWidth = 2.2 * s
ictx.lineCap = 'round'
ictx.beginPath()
ictx.moveTo(9 * s, 8.5 * s)
ictx.lineTo(9 * s, 19.5 * s)
ictx.stroke()
ictx.strokeStyle = TOKENS.ink
ictx.beginPath()
ictx.moveTo(19.2 * s, 8.5 * s)
ictx.lineTo(12.1 * s, 15.2 * s)
ictx.lineTo(19.3 * s, 21.5 * s)
ictx.stroke()

const png = await icon.encode('png')
writeFileSync('public/apple-touch-icon.png', png)
console.log(`apple-touch-icon.png  ${(png.length / 1024).toFixed(1)} KB  ${size}×${size}`)
