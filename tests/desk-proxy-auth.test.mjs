import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { NextRequest } from 'next/server.js';
import { resolveDeskStorageMode } from '../features/desk/storage/mode.ts';

const source = ts.transpileModule(readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadProxy({ user = null, forbidAuth = false, refresh = false } = {}) {
  const nativeRequire = createRequire(import.meta.url);
  const compiled = { exports: {} };
  const calls = { clients: 0, users: 0 };
  const require = id => {
    if (id === './features/desk/storage/mode') return { resolveDeskStorageMode };
    if (id !== '@supabase/ssr') return nativeRequire(id);
    return {
      createServerClient(_url, _key, options) {
        calls.clients++;
        if (forbidAuth) throw new Error('Local Desk attempted cloud authentication');
        return { auth: { async getUser() {
          calls.users++;
          if (refresh) options.cookies.setAll([{ name: 'test-refreshed-session', value: 'synthetic', options: { path: '/', httpOnly: true, sameSite: 'lax' } }]);
          return { data: { user }, error: null };
        } } };
      },
    };
  };
  new Function('require', 'module', 'exports', source)(require, compiled, compiled.exports);
  return { proxy: compiled.exports.proxy, calls };
}

test('local Desk requests bypass cloud client creation and user lookups', async () => {
  const { proxy, calls } = loadProxy({ forbidAuth: true });
  for (const route of ['/desk', '/desk/local-note', '/desk?storage=local', '/desk?storage=hosted&storage=local', '/offline/desk?storage=hosted']) {
    const response = await proxy(new NextRequest(`http://localhost${route}`));
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get('x-middleware-next'), '1');
  }
  assert.deepEqual(calls, { clients: 0, users: 0 });
});

test('an unsigned explicit hosted Desk request requires cloud auth', async (t) => {
  t.mock.method(console, 'log', () => {});
  const { proxy, calls } = loadProxy();
  const response = await proxy(new NextRequest('http://localhost/desk?storage=hosted'));
  assert.equal(response.status, 307);
  assert.equal(response.headers.get('location'), 'http://localhost/');
  assert.deepEqual(calls, { clients: 1, users: 1 });
});

test('a local query cannot exempt API or unrelated protected requests', async (t) => {
  t.mock.method(console, 'log', () => {});
  const { proxy, calls } = loadProxy();
  const apiResponse = await proxy(new NextRequest('http://localhost/api/workspaces?storage=local'));
  assert.equal(apiResponse.headers.get('x-middleware-next'), '1', 'The API route retains its independent authentication handler');
  const pageResponse = await proxy(new NextRequest('http://localhost/library?storage=local'));
  assert.equal(pageResponse.status, 307);
  assert.deepEqual(calls, { clients: 2, users: 2 });
});

test('signed-in hosted requests keep refreshed session cookies', async (t) => {
  t.mock.method(console, 'log', () => {});
  const { proxy, calls } = loadProxy({ user: { id: 'test-user' }, refresh: true });
  const response = await proxy(new NextRequest('http://localhost/desk/note?storage=hosted'));
  assert.equal(response.status, 200);
  assert.equal(response.cookies.get('test-refreshed-session')?.value, 'synthetic');
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
  assert.deepEqual(calls, { clients: 1, users: 1 });
});

test('a hosted sign-in redirect still forwards refreshed cookies', async (t) => {
  t.mock.method(console, 'log', () => {});
  const { proxy } = loadProxy({ user: { id: 'test-user' }, refresh: true });
  const response = await proxy(new NextRequest('http://localhost/login'));
  assert.equal(response.status, 307);
  assert.equal(response.headers.get('location'), 'http://localhost/home');
  assert.equal(response.cookies.get('test-refreshed-session')?.value, 'synthetic');
});
