import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { markSvg } from '../components/brand/omnaveMark.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const bytes = (p) => readFileSync(new URL(`../${p}`, import.meta.url))

test('the browser tab uses the transparent, enlarged favicon, not the phone app icon', () => {
  const layout = read('app/layout.tsx')
  assert.match(layout, /icon: \[[^\]]*'\/favicon\.ico'[^\]]*'\/favicon\.svg'/s)
  assert.match(layout, /apple: '\/apple-touch-icon\.png'/)
  const svg = read('public/favicon.svg')
  assert.doesNotMatch(svg, /<rect width="48" height="48"/, 'no background square')
  assert.match(svg, /scale\(1\.1\d*\)/, 'mark enlarged to fill the tab icon')
})

test('the phone icon sits on a dark background with a larger mark', () => {
  const script = read('scripts/render-brand-icons.mjs')
  assert.match(script, /const DARK = '#1F1B2E'/)
  assert.match(script, /'public\/icon\.png', 512, \{ background: DARK, scale: 0\.7\d* \}/)
  assert.match(script, /'public\/apple-touch-icon\.png', 180, \{ background: DARK/)
  // PNG files really are PNGs at the stated size (width/height live at bytes 16..23 of the IHDR chunk).
  const png = bytes('public/icon.png')
  assert.equal(png.readUInt32BE(16), 512)
  assert.equal(bytes('public/apple-touch-icon.png').readUInt32BE(16), 180)
})

test('the favicon file holds 16, 32 and 48 px images', () => {
  const ico = bytes('public/favicon.ico')
  assert.equal(ico.readUInt16LE(4), 3)
  assert.deepEqual([0, 1, 2].map((i) => ico.readUInt8(6 + i * 16)), [16, 32, 48])
})

test('markSvg can enlarge the mark beyond its margins without a background', () => {
  const svg = markSvg({ scale: 1.15 })
  assert.match(svg, /translate\(-3\.6\d* -3\.6\d*\) scale\(1\.15\)/)
  assert.doesNotMatch(svg, /<rect width="48"/)
})
