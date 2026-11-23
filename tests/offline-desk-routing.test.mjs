import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveOfflineDeskRoute, createLocalNavigator } from '../features/desk/storage/offlineRoute.ts';

const ID = '11111111-1111-4111-8111-111111111111';

function fakeWindow(pathname, search = '') {
  const listeners = new Map();
  const win = {
    location: { pathname, search, assigned: [], assign(url) { win.location.assigned.push(url); } },
    history: {
      pushed: [],
      pushState(_s, _t, url) {
        const u = new URL(url, 'https://x.invalid');
        win.location.pathname = u.pathname;
        win.location.search = u.search;
        win.history.pushed.push(url);
      },
    },
    addEventListener: (t, f) => listeners.set(t, [...(listeners.get(t) ?? []), f]),
    removeEventListener: (t, f) => listeners.set(t, (listeners.get(t) ?? []).filter(x => x !== f)),
    back(path, search = '') { win.location.pathname = path; win.location.search = search; (listeners.get('popstate') ?? []).forEach(f => f()); },
    count: t => (listeners.get(t) ?? []).length,
  };
  return win;
}

test('landing, workspace, and unknown routes resolve from the real location; storage is always local', () => {
  assert.deepEqual(resolveOfflineDeskRoute('/offline/desk', ''), { kind: 'landing' });
  assert.deepEqual(resolveOfflineDeskRoute('/desk/', '?storage=hosted'), { kind: 'landing' });
  assert.deepEqual(resolveOfflineDeskRoute(`/desk/${ID}`, '?tab=quiz&storage=hosted'), { kind: 'workspace', workspaceId: ID, tab: 'quiz' });
  assert.deepEqual(resolveOfflineDeskRoute(`/desk/${ID}/`, ''), { kind: 'workspace', workspaceId: ID, tab: null });
  assert.deepEqual(resolveOfflineDeskRoute(`/desk/${ID}`, '?tab=a&tab=b'), { kind: 'workspace', workspaceId: ID, tab: 'a' });
  for (const bad of ['/library', '/desktop', `/desk/${ID}/extra`, '/desk/%E0%A4%A', '/api/desk']) {
    assert.deepEqual(resolveOfflineDeskRoute(bad, ''), { kind: 'unknown' }, bad);
  }
});

test('navigating pushes history, notifies, drops hosted selection, and works for runtime-created ids', () => {
  const win = fakeWindow('/desk');
  const seen = [];
  const nav = createLocalNavigator(win, loc => seen.push(loc));
  nav.navigate(`/desk/${ID}?storage=hosted`);
  assert.deepEqual(win.history.pushed, [`/desk/${ID}`]);
  assert.deepEqual(seen.at(-1), { pathname: `/desk/${ID}`, search: '' });
  assert.deepEqual(win.location.assigned, [], 'no full page load, so no RSC or server fetch');
});

test('Back/Forward re-reads the location without any navigation request', () => {
  const win = fakeWindow(`/desk/${ID}`);
  const seen = [];
  const nav = createLocalNavigator(win, loc => seen.push(loc));
  win.back('/desk');
  assert.deepEqual(seen.at(-1), { pathname: '/desk', search: '' });
  assert.deepEqual(win.location.assigned, []);
  nav.stop();
  assert.equal(win.count('popstate'), 0);
});

test('targets outside Desk fall back to a full navigation instead of being faked', () => {
  const win = fakeWindow('/desk');
  const nav = createLocalNavigator(win, () => {});
  nav.navigate('/library');
  assert.deepEqual(win.location.assigned, ['/library']);
  assert.deepEqual(win.history.pushed, []);
  nav.navigate('https://evil.example/desk');
  assert.deepEqual(win.location.assigned, ['/library'], 'cross-origin targets are ignored');
});

test('the local Library route is its own route, not a workspace ID', () => {
  assert.deepEqual(resolveOfflineDeskRoute('/desk/library', ''), { kind: 'library' });
  assert.deepEqual(resolveOfflineDeskRoute('/desk/library/', '?storage=hosted'), { kind: 'library' });
  assert.deepEqual(resolveOfflineDeskRoute('/desk/library/extra', ''), { kind: 'unknown' });
});
