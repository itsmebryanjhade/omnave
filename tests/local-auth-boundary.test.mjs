import assert from 'node:assert/strict';
import test from 'node:test';
import { DESK_STORAGE_MODE_EVENT, resolveDeskStorageMode } from '../features/desk/storage/mode.ts';
import {
  createCloudGate,
  currentModeFor,
  exposedAuthLoading,
  observeDeskStorageMode,
  onboardingRedirect,
} from '../features/desk/storage/authBoundary.ts';

const shared = { resolve: resolveDeskStorageMode, eventName: DESK_STORAGE_MODE_EVENT };

function fakeWindow(pathname, search = '') {
  const listeners = new Map();
  const win = {
    location: { pathname, search },
    addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn)),
    fire: (type) => (listeners.get(type) ?? []).forEach((fn) => fn({ type })),
    count: (type) => (listeners.get(type) ?? []).length,
    go(path, query = '') {
      win.location = { pathname: path, search: query };
    },
  };
  return win;
}

test('mode observer reads the real browser location after subscribing and follows popstate and the shared event', () => {
  const win = fakeWindow('/desk', '');
  const seen = [];
  const stop = observeDeskStorageMode(win, (mode) => seen.push(mode), shared);
  assert.deepEqual(seen, ['local']);

  win.go('/desk', '?storage=hosted');
  win.fire(DESK_STORAGE_MODE_EVENT); // query-only switch: pathname never changed
  win.go('/home');
  win.fire('popstate');
  assert.deepEqual(seen, ['local', 'hosted', null]);

  stop();
  assert.equal(win.count('popstate'), 0);
  assert.equal(win.count(DESK_STORAGE_MODE_EVENT), 0);
  win.fire('popstate');
  assert.equal(seen.length, 3);
});

test('mode observer does not re-notify when the mode is unchanged', () => {
  const win = fakeWindow('/desk/abc', '?tab=quiz');
  const seen = [];
  observeDeskStorageMode(win, (mode) => seen.push(mode), shared);
  win.fire('popstate');
  win.fire(DESK_STORAGE_MODE_EVENT);
  assert.deepEqual(seen, ['local']);
});

test('cloud work is disabled for local and unresolved modes and enabled for hosted and unrelated routes', () => {
  const gate = createCloudGate();
  assert.equal(gate.begin(), null, 'unresolved mode must not start cloud work');
  gate.setMode('local');
  assert.equal(gate.begin(), null);
  gate.setMode('hosted');
  assert.notEqual(gate.begin(), null);
  gate.setMode(null);
  assert.notEqual(gate.begin(), null);
});

test('entering local mode invalidates in-flight cloud work so stale responses are ignored', () => {
  const gate = createCloudGate();
  gate.setMode('hosted');
  const token = gate.begin();
  assert.equal(gate.isCurrent(token), true);
  gate.setMode('hosted'); // same mode: no invalidation
  assert.equal(gate.isCurrent(token), true);
  gate.setMode('local');
  assert.equal(gate.isCurrent(token), false);
  gate.setMode('hosted');
  assert.equal(gate.isCurrent(token), false, 'a response from the previous hosted session stays stale');
  assert.equal(gate.isCurrent(gate.begin()), true);
  assert.equal(gate.isCurrent(null), false);
});

test('local mode is never loading; hosted waits for a real session check even if the preceding state looked settled', () => {
  assert.equal(exposedAuthLoading({ mode: 'local', loading: true, settled: false }), false);
  // local -> hosted: stale loading=false/user=null must not be trusted until settled
  assert.equal(exposedAuthLoading({ mode: 'hosted', loading: false, settled: false }), true);
  assert.equal(exposedAuthLoading({ mode: 'hosted', loading: false, settled: true }), false);
  assert.equal(exposedAuthLoading({ mode: 'hosted', loading: true, settled: true }), true);
  assert.equal(exposedAuthLoading({ mode: undefined, loading: false, settled: true }), true);
  assert.equal(exposedAuthLoading({ mode: null, loading: false, settled: false }), true);
  assert.equal(exposedAuthLoading({ mode: null, loading: false, settled: true }), false);
});

test('onboarding guard bypasses redirects in local Desk mode, including incomplete cloud onboarding', () => {
  const incomplete = { user_metadata: {} };
  assert.equal(onboardingRedirect({ mode: 'local', user: null, loading: false, pathname: '/desk' }), null);
  assert.equal(onboardingRedirect({ mode: 'local', user: incomplete, loading: false, pathname: '/desk' }), null);
  assert.equal(onboardingRedirect({ mode: 'local', user: null, loading: false, pathname: '/offline/desk' }), null);
});

test('onboarding guard waits while mode or auth is unresolved', () => {
  assert.equal(onboardingRedirect({ mode: undefined, user: null, loading: false, pathname: '/desk' }), null);
  assert.equal(onboardingRedirect({ mode: 'hosted', user: null, loading: true, pathname: '/desk' }), null);
});

test('hosted and normal cloud routes keep the existing redirects', () => {
  const done = { user_metadata: { onboarding_complete: true } };
  const incomplete = { user_metadata: {} };
  assert.equal(onboardingRedirect({ mode: 'hosted', user: null, loading: false, pathname: '/desk' }), '/');
  assert.equal(onboardingRedirect({ mode: null, user: null, loading: false, pathname: '/library' }), '/');
  assert.equal(onboardingRedirect({ mode: null, user: null, loading: false, pathname: '/login' }), null);
  assert.equal(onboardingRedirect({ mode: null, user: null, loading: false, pathname: '/privacy' }), null);
  assert.equal(onboardingRedirect({ mode: 'hosted', user: incomplete, loading: false, pathname: '/desk' }), '/welcome');
  assert.equal(onboardingRedirect({ mode: null, user: incomplete, loading: false, pathname: '/welcome' }), null);
  // A finished setup may stay on /welcome: its summary screen shows after saving, and the page edits the setup later.
  assert.equal(onboardingRedirect({ mode: null, user: done, loading: false, pathname: '/welcome' }), null);
  assert.equal(onboardingRedirect({ mode: 'hosted', user: done, loading: false, pathname: '/desk' }), null);
});

test('a mode observed for another pathname is unresolved, so landing on /desk from a public page is not redirected away', () => {
  assert.equal(currentModeFor({ pathname: '/', mode: null }, '/desk'), undefined);
  assert.equal(onboardingRedirect({ mode: currentModeFor({ pathname: '/', mode: null }, '/desk'), user: null, loading: false, pathname: '/desk' }), null);
  assert.equal(currentModeFor({ pathname: '/desk', mode: 'local' }, '/desk'), 'local');
  assert.equal(currentModeFor({ pathname: '/desk', mode: 'hosted' }, '/library'), undefined);
  assert.equal(currentModeFor(null, '/desk'), undefined);
});
