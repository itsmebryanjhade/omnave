import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import nextConfig from '../next.config.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('the old /home dashboard redirects to the merged Home (temporary, so it can be reversed)', async () => {
  const redirects = await nextConfig.redirects()
  assert.deepEqual(redirects, [{ source: '/home', destination: '/desk', permanent: false }])
})

test('the installed app starts on Home directly, with no redirect on a cold start', () => {
  assert.match(read('app/manifest.ts'), /start_url:\s*'\/desk'/)
})

test('nothing in the header sends people to the retired /home page', () => {
  const header = read('components/Header.tsx')
  assert.doesNotMatch(header, /router\.push\('\/home'\)/)
})
