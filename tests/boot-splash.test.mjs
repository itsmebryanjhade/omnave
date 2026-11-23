import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { SPLASH_DELAY_MS, SPLASH_MIN_SHOW_MS, splashExitWait } from '../lib/bootSplash.ts'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('a fast load never shows the splash; a slow one keeps it long enough not to flash', () => {
  assert.equal(SPLASH_DELAY_MS, 800)
  assert.equal(SPLASH_MIN_SHOW_MS, 600)
  // Ready before the splash fades in: remove it at once (it was never visible).
  assert.equal(splashExitWait(300), 0)
  assert.equal(splashExitWait(799), 0)
  // Ready just after it appeared: hold it until it has been on screen for the minimum.
  assert.equal(splashExitWait(900), 500)
  // Ready long after: leave straight away.
  assert.equal(splashExitWait(4000), 0)
})

test('the splash is in the first HTML, hidden until the delay passes, and decorative', () => {
  const html = renderComponent(new URL('../components/BootSplash.tsx', import.meta.url), 'BootSplash', {})
  assert.match(html, /class="boot-splash"/)
  assert.match(html, /aria-hidden="true"/)
  assert.match(html, /boot-splash-mark/)
  assert.match(html, /boot-splash-bar/)
  assert.match(html, /--boot-splash-delay:800ms/)
})

test('CSS fades it in after the delay, builds the mark, and stays still for reduced motion', () => {
  const css = read('app/globals.css')
  assert.match(css, /\.boot-splash \{[^}]*opacity: 0[^}]*animation: boot-splash-in[^}]*var\(--boot-splash-delay\)/s)
  assert.match(css, /@keyframes boot-splash-drop/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.boot-splash-mark \*/)
  // Dismissal lives on <html>, so a re-created splash element is hidden at once and never restarts its delay.
  assert.match(css, /html\[data-boot-splash="leaving"\] \.boot-splash/)
  assert.match(css, /html\[data-boot-splash="done"\] \.boot-splash \{ display: none; \}/)
  assert.match(read('components/BootSplash.tsx'), /const root = document\.documentElement;[\s\S]*root\.dataset\.bootSplash = 'done'/)
  // Without JavaScript the splash would never be dismissed, so it gives up on its own.
  assert.match(css, /boot-splash-out [^;]*1[0-9]s/)
})

test('the layout uses the new splash and the old fixed 1.5 s splash is gone', () => {
  const layout = read('app/layout.tsx')
  assert.match(layout, /<BootSplash \/>/)
  assert.doesNotMatch(layout, /SplashScreen/)
  assert.ok(!existsSync(new URL('../components/SplashScreen.tsx', import.meta.url)))
})
