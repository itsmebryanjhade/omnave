import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')

const tokens = {
  '--ux-canvas': '#F7F3EE',
  '--ux-surface': '#FFFFFF',
  '--ux-border': '#EDE7DE',
  '--ux-ink': '#1F1B2E',
  '--ux-muted': '#5B5670',
  '--ux-brand': '#6949a8',
  '--ux-brand-hover': '#563b8c',
  '--ux-notes-bg': '#E9E2F7',
  '--ux-notes-ink': '#4B3485',
  '--ux-cards-bg': '#FBE3D2',
  '--ux-cards-ink': '#9A4A14',
  '--ux-quiz-bg': '#F8D9DE',
  '--ux-quiz-ink': '#9C2F45',
  '--ux-summary-bg': '#D8F0E2',
  '--ux-summary-ink': '#1F6B45',
  '--ux-import-bg': '#DCEFFB',
  '--ux-import-ink': '#1F5E8C',
}

for (const [name, value] of Object.entries(tokens)) {
  test(`${name} is ${value}`, () => {
    assert.match(css, new RegExp(`${name}:\\s*${value};`, 'i'))
  })
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('text pairs meet 4.5:1 contrast', () => {
  const pairs = [['ink', 'canvas'], ['muted', 'canvas'], ['muted', 'surface']]
  for (const t of ['notes', 'cards', 'quiz', 'summary', 'import']) pairs.push([`${t}-ink`, `${t}-bg`])
  for (const [fg, bg] of pairs) {
    const f = tokens[`--ux-${fg}`]
    const b = tokens[`--ux-${bg}`]
    assert.ok(ratio(f, b) >= 4.5, `${fg} on ${bg} is ${ratio(f, b).toFixed(2)}`)
  }
  assert.ok(ratio('#FFFFFF', tokens['--ux-brand']) >= 4.5, 'white on brand')
})

test('existing tokens are untouched', () => {
  assert.match(css, /--omnave-canvas:\s*#FFFFFF;/)
})
