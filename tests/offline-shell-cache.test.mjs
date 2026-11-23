import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';

const SW = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://omnave.test';
const MANIFEST = { version: 'v2', shellUrl: '/offline/desk', assets: ['/_next/static/a.js', '/_next/static/b.css'] };

function harness({ responses = {}, failing = new Set(), preCaches = {} } = {}) {
  const handlers = {};
  const stores = new Map(Object.entries(preCaches).map(([name, urls]) => [name, new Map(urls.map(u => [u, new Response('old ' + u)]))]));
  const fetched = [];
  const key = r => {
    const u = new URL(typeof r === 'string' ? r : r.url, ORIGIN);
    return u.pathname + u.search;
  };
  const cacheApi = name => ({
    addAll: async urls => { for (const u of urls) await cacheApi(name).add(u); },
    add: async u => {
      const res = await fetchImpl(u);
      if (!res.ok) throw new Error('bad ' + u);
      await cacheApi(name).put(u, res);
    },
    put: async (r, res) => {
      if (!stores.has(name)) stores.set(name, new Map());
      stores.get(name).set(key(r), res.clone());
    },
    match: async r => stores.get(name)?.get(key(r))?.clone(),
  });
  const fetchImpl = async (req, init) => {
    const k = key(req);
    fetched.push({ key: k, init });
    if (failing.has(k)) throw new TypeError('offline');
    if (k in responses) return new Response(responses[k]);
    if (k === '/offline-assets.json') return new Response(JSON.stringify(MANIFEST));
    return new Response('net ' + k);
  };
  const caches = {
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      return cacheApi(name);
    },
    has: async name => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    match: async r => {
      for (const [, s] of stores) {
        const v = s.get(key(r));
        if (v) return v.clone();
      }
    },
  };
  const self = {
    location: { href: ORIGIN + '/sw.js?v=v2', origin: ORIGIN },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(SW, { self, caches, fetch: fetchImpl, URL, Response, Promise, console });
  const run = async (type, event) => {
    let p;
    handlers[type]({ ...event, waitUntil: x => { p = x; }, respondWith: x => { p = x; event.responded = true; } });
    return p;
  };
  const request = (path, mode = 'navigate', headers = {}, destination = mode === 'navigate' ? 'document' : '') => (
    { request: { method: 'GET', url: ORIGIN + path, mode, destination, headers: new Headers(headers) } }
  );
  const navigate = async (path, mode, headers) => {
    const event = request(path, mode, headers);
    const res = await run('fetch', event);
    return { intercepted: event.responded === true, text: res ? await res.text() : null };
  };
  return { stores, fetched, run, navigate, request, handlers };
}

test('install prepares the complete versioned shell, including the shell page itself', async () => {
  const h = harness();
  await h.run('install', {});
  const cache = h.stores.get('omnave-shell-v2');
  assert.deepEqual([...cache.keys()].sort(), ['/_next/static/a.js', '/_next/static/b.css', '/offline/desk']);
  assert.equal(h.fetched[0].key, '/offline-assets.json');
  assert.equal(h.fetched[0].init.cache, 'no-store');
});

test('a partial precache fails installation, leaves no ready cache, and keeps the previous complete shell', async () => {
  const h = harness({ failing: new Set(['/_next/static/b.css']), preCaches: { 'omnave-shell-v1': ['/offline/desk'] } });
  await assert.rejects(h.run('install', {}));
  assert.equal(h.stores.has('omnave-shell-v2'), false);
  assert.equal(h.stores.has('omnave-shell-v1'), true);
});

test('a manifest for a different version than the registered worker is rejected', async () => {
  const h = harness({ responses: { '/offline-assets.json': JSON.stringify({ ...MANIFEST, version: 'v3' }) } });
  await assert.rejects(h.run('install', {}));
  assert.equal(h.stores.has('omnave-shell-v2'), false);
});

test('activation removes only obsolete owned shell caches', async () => {
  const h = harness({ preCaches: { 'omnave-shell-v1': ['/x'], 'omnave-shell-v2': ['/offline/desk'], 'workbox-precache': ['/y'], 'omnave-cache-v1': ['/z'] } });
  await h.run('activate', {});
  assert.deepEqual([...h.stores.keys()].sort(), ['omnave-cache-v1', 'omnave-shell-v2', 'workbox-precache']);
});

test('offline Desk navigation, including a never-visited workspace URL, gets the data-free shell', async () => {
  const ID = '/desk/11111111-1111-4111-8111-111111111111';
  const h = harness({ failing: new Set([ID, '/desk?tab=quiz', '/home']), preCaches: { 'omnave-shell-v2': ['/offline/desk', '/~offline'] } });
  assert.equal((await h.navigate(ID)).text, 'old /offline/desk');
  assert.equal((await h.navigate('/desk?tab=quiz')).text, 'old /offline/desk');
  assert.equal((await h.navigate('/home')).text, 'old /~offline', 'other pages keep the generic fallback');
});

test('explicit hosted Desk navigation is never answered with the local shell', async () => {
  const h = harness({ failing: new Set(['/desk?storage=hosted']), preCaches: { 'omnave-shell-v2': ['/offline/desk', '/~offline'] } });
  assert.equal((await h.navigate('/desk?storage=hosted')).text, 'old /~offline');
});

test('online navigation uses the network', async () => {
  const h = harness({ preCaches: { 'omnave-shell-v2': ['/offline/desk'] } });
  assert.equal((await h.navigate('/desk/abc')).text, 'net /desk/abc');
});

test('API, Supabase, and RSC requests are not intercepted or cached', async () => {
  const h = harness({ preCaches: { 'omnave-shell-v2': ['/offline/desk'] } });
  assert.equal((await h.navigate('/api/library', 'cors')).intercepted, false);
  assert.equal((await h.navigate('/desk/abc?_rsc=1x', 'cors')).intercepted, false);
  assert.equal((await h.navigate('/desk/abc', 'cors', { RSC: '1' })).intercepted, false);
  const event = { request: { method: 'GET', url: 'https://abc.supabase.co/rest/v1/x', mode: 'cors', destination: '', headers: new Headers() } };
  h.handlers.fetch({ ...event, respondWith: () => { event.responded = true; } });
  assert.equal(event.responded, undefined);
  assert.deepEqual([...h.stores.get('omnave-shell-v2').keys()], ['/offline/desk']);
});

test('prepared static assets come from the current cache, not the network or another version', async () => {
  const h = harness({
    failing: new Set(['/_next/static/a.js', '/_next/static/other.js']),
    preCaches: { 'omnave-shell-v2': ['/_next/static/a.js'], 'omnave-shell-v1': ['/_next/static/other.js'] },
  });
  const hit = h.request('/_next/static/a.js', 'no-cors', {}, 'script');
  assert.equal(await (await h.run('fetch', hit)).text(), 'old /_next/static/a.js');
  const miss = h.request('/_next/static/other.js', 'no-cors', {}, 'script');
  await assert.rejects(h.run('fetch', miss));
});

test('readiness requires the shell page and every asset; the worker URL carries the build version', async () => {
  const { shellReadiness, shellWorkerUrl } = await import('../lib/offlineShellStatus.ts');
  assert.equal(shellReadiness(MANIFEST, ['/offline/desk', '/_next/static/a.js']), 'preparing');
  assert.equal(shellReadiness(MANIFEST, ['/offline/desk', '/_next/static/a.js', '/_next/static/b.css']), 'ready');
  assert.equal(shellWorkerUrl({ version: 'a b' }), '/sw.js?v=a%20b');
});

test('an unreachable manifest means ready when a worker already controls the page, and failed when none does', async () => {
  const { statusWhenManifestUnavailable } = await import('../lib/offlineShellStatus.ts');
  assert.equal(statusWhenManifestUnavailable({ controlled: true }), 'ready');
  assert.equal(statusWhenManifestUnavailable({ controlled: false }), 'failed');
});
