import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Theme is a component contract; checking it must not require a real account or start a competing Next server.
test('welcome onboarding uses the light surface at every breakpoint', async () => {
  for (const file of ['app/welcome/page.tsx','components/onboarding/SetupFlow.tsx']) {
    const source = await readFile(new URL(`../${file}`,import.meta.url),'utf8');
    assert.match(source,/bg-\[var\(--ux-canvas\)\]/,file);
    assert.doesNotMatch(source,/md:bg-\[#(?:1c1c1c|232323)\]/,file);
  }
});
