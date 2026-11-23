import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { knownAccount } from '../features/desk/storage/authBoundary.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('the account this browser last signed in as is read from the device cache, with no network', () => {
  const cached = JSON.stringify({ id: 'u1', email: 'omnave@test.com', user_metadata: { full_name: 'Omnave' }, plan_type: 'pro' })
  assert.deepEqual(knownAccount(cached), { name: 'Omnave', email: 'omnave@test.com', plan: 'pro' })
  // Falls back to the email name, and to the free plan when the plan is unknown.
  assert.deepEqual(knownAccount(JSON.stringify({ email: 'sam@school.edu' })), { name: 'sam', email: 'sam@school.edu', plan: 'free' })
  // Nothing cached, or something unreadable, means no known account.
  for (const raw of [null, '', 'not json', 'null', '"text"', JSON.stringify({ user_metadata: {} })]) assert.equal(knownAccount(raw), null, String(raw))
})

test('local pages show that cached account in the sidebar and header; the cloud user stays signed out of local mode', () => {
  const context = read('context/UserContext.tsx')
  assert.match(context, /knownAccount\(/)
  assert.match(context, /account:/)
  // Local mode still clears the cloud user, so no cloud request or realtime runs there.
  assert.match(context, /if \(!cloudEnabled\) \{[\s\S]*?setUser\(null\);/)
  for (const file of ['components/navigation/DesktopSidebar.tsx', 'components/Header.tsx']) assert.match(read(file), /\baccount\b/, file)
})
