import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { afterSignInPath, safeNextPath } from '../lib/auth/oauth.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('after Google sign-in, only same-site paths are honoured (no open redirect)', () => {
  assert.equal(safeNextPath('/desk/library'), '/desk/library')
  assert.equal(safeNextPath('/desk?tab=quiz'), '/desk?tab=quiz')
  for (const bad of [null, '', 'desk', 'https://evil.example', '//evil.example', '/\\evil.example', '/%2F%2Fevil.example', 'javascript:alert(1)'])
    assert.equal(safeNextPath(bad), null, String(bad))
})

test('new Google accounts finish onboarding; returning ones land on Home or where they were going', () => {
  assert.equal(afterSignInPath({ user_metadata: {} }, null), '/welcome')
  assert.equal(afterSignInPath({ user_metadata: { onboarding_complete: true } }, null), '/desk')
  assert.equal(afterSignInPath({ user_metadata: { onboarding_complete: true } }, '/progress'), '/progress')
  // Onboarding still comes first for a brand-new account, even with a destination.
  assert.equal(afterSignInPath({ user_metadata: {} }, '/progress'), '/welcome')
})

test('the Google button starts Supabase OAuth and returns through the callback route', () => {
  const form = read('components/auth/AuthForm.tsx')
  assert.match(form, /signInWithOAuth\(\{\s*provider: 'google'/)
  assert.match(form, /redirectTo: `\$\{window\.location\.origin\}\/auth\/callback/)
  assert.doesNotMatch(form, /Coming soon/)
  assert.doesNotMatch(form, /disabled aria-disabled="true"[^>]*>\s*<svg/)
})

test('the callback route exchanges the code for a session and redirects safely', () => {
  const file = 'app/auth/callback/route.ts'
  assert.ok(existsSync(new URL(`../${file}`, import.meta.url)))
  const route = read(file)
  assert.match(route, /exchangeCodeForSession\(code\)/)
  assert.match(route, /afterSignInPath\(/)
  assert.match(route, /safeNextPath\(/)
  // Failures go back to the login page with a reason instead of a blank error.
  assert.match(route, /\/login\?error=/)
})

test('the privacy policy explains what Google sign-in shares and how it is used', () => {
  const privacy = read('app/privacy/page.tsx')
  assert.match(privacy, /Signing in with Google/)
  assert.match(privacy, /name, email address and profile picture/)
  assert.match(privacy, /do not use your Google data for advertising/)
  assert.match(privacy, /do not sell/)
})
