import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

const url = (p) => new URL(`../${p}`, import.meta.url)
const read = (p) => readFileSync(url(p), 'utf8')

test('sign-in and sign-up are their own pages at /login and /signup', () => {
  for (const [file, mode] of [['app/login/page.tsx', 'login'], ['app/signup/page.tsx', 'signup']]) {
    assert.ok(existsSync(url(file)), file)
    assert.match(read(file), new RegExp(`<AuthPage mode="${mode}"`), file)
  }
})

test('the auth pages render outside the app shell (no sidebar)', () => {
  const shell = read('components/layout/WorkspaceShell.tsx')
  assert.match(shell, /'\/login'/)
  assert.match(shell, /'\/signup'/)
})

test('the form keeps its safeguards and adds proper autofill and labels', () => {
  const form = read('components/auth/AuthForm.tsx')
  // Same behaviour as before: single-flight verification, password rules, friendly errors.
  assert.match(form, /if \(authStep === 'verify' && verificationInFlightRef\.current\) return/)
  assert.match(form, /getFriendlyAuthError/)
  assert.match(form, /hasMinLength && hasNumber && hasSpecial/)
  // Autofill and accessibility.
  // The hint may sit in a plain attribute or inside a ternary on the same line.
  for (const hint of ['email', 'current-password', 'new-password', 'one-time-code', 'name']) {
    assert.ok(form.split('\n').some((line) => line.includes('autoComplete=') && (line.includes(`'${hint}'`) || line.includes(`"${hint}"`))), hint)
  }
  assert.match(form, /htmlFor=/)
  assert.match(form, /role="alert"/)
  assert.match(form, /aria-pressed=\{showPassword\}/)
  // Navigation between the two pages and to the app.
  assert.match(form, /href="\/signup"/)
  assert.match(form, /href="\/login"/)
  // Account first: the auth pages do not offer a way around signing in.
  assert.doesNotMatch(form, /without an account|href="\/desk"/)
  assert.doesNotMatch(form, /'\/home'/)
  // New design system, not the old look.
  assert.match(form, /var\(--ux-/)
  assert.doesNotMatch(form, /\/omnave\.png|text-gray-\d|bg-gray-\d|#6949a8/)
})

test('the landing page links to the auth pages instead of opening a modal', () => {
  const page = read('app/page.tsx')
  assert.doesNotMatch(page, /AuthModal/)
  assert.match(page, /router\.push\('\/signup'\)/)
  assert.match(page, /router\.push\('\/login'\)/)
  assert.ok(!existsSync(url('components/AuthModal.tsx')), 'the old modal is removed')
})
