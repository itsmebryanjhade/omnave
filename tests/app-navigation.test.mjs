import assert from 'node:assert/strict';
import test from 'node:test';
import * as navigation from '../lib/navigation/appNavigation.ts';

const { APP_NAV_ITEMS, NEW_ACTION, isAppNavItemActive, getActiveAppNavKey } = navigation;
const item = (key) => APP_NAV_ITEMS.find((i) => i.key === key);

test('APP_NAV_ITEMS defines Home, Library, Progress, Profile in order (Desk is merged into Home)', () => {
  assert.deepEqual(APP_NAV_ITEMS.map((i) => i.key), ['home', 'library', 'progress', 'profile']);
  assert.deepEqual(APP_NAV_ITEMS.map((i) => i.label), ['Home', 'Library', 'Progress', 'Profile']);
  assert.deepEqual(APP_NAV_ITEMS.map((i) => i.href), ['/desk', '/desk/library', '/progress', '/profile']);
});

test('Library opens the local Library; the cloud /library page still counts as Library when open', () => {
  assert.equal(item('library').href, '/desk/library');
  assert.equal(isAppNavItemActive(item('library'), '/library'), true);
});

test('New opens the create tiles on Home', () => {
  assert.equal(NEW_ACTION.label, 'New');
  assert.equal(NEW_ACTION.href, '/desk#create');
});

test('Home matches /home plus the Desk routes and legacy /lesson and /upload', () => {
  const home = item('home');
  for (const path of ['/home', '/home/dashboard', '/desk', '/desk/ws-123', '/upload', '/lesson/lesson-456', '/lesson']) {
    assert.equal(isAppNavItemActive(home, path), true, path);
  }
  for (const path of ['/homepage', '/homework', '/', '/desktop', '/uploader', '/lessons-learned', '/library']) {
    assert.equal(isAppNavItemActive(home, path), false, path);
  }
});

test('Library matches /library and the local Library, nothing similar', () => {
  const library = item('library');
  for (const path of ['/library', '/library/doc-123', '/desk/library']) {
    assert.equal(isAppNavItemActive(library, path), true, path);
  }
  for (const path of ['/library-books', '/home', '/desk']) {
    assert.equal(isAppNavItemActive(library, path), false, path);
  }
});

test('getActiveAppNavKey picks the most specific item, so /desk/library lights only Library', () => {
  assert.equal(getActiveAppNavKey('/desk/library'), 'library');
  assert.equal(getActiveAppNavKey('/desk/ws-1'), 'home');
  assert.equal(getActiveAppNavKey('/desk'), 'home');
  assert.equal(getActiveAppNavKey('/library'), 'library');
  assert.equal(getActiveAppNavKey('/settings/billing'), 'profile');
  assert.equal(getActiveAppNavKey('/nowhere'), null);
  assert.equal(getActiveAppNavKey(''), null);
});

test('Progress navigation item matches /progress and does not match false positives', () => {
  const progress = item('progress');
  assert.equal(isAppNavItemActive(progress, '/progress'), true);
  assert.equal(isAppNavItemActive(progress, '/progress/stats'), true);
  assert.equal(isAppNavItemActive(progress, '/progressive'), false);
  assert.equal(isAppNavItemActive(progress, '/desk'), false);
});

test('Profile navigation item matches /profile and alias /settings', () => {
  const profile = item('profile');
  for (const path of ['/profile', '/profile/edit', '/settings', '/settings/billing']) {
    assert.equal(isAppNavItemActive(profile, path), true, path);
  }
  for (const path of ['/profiles', '/settings-menu', '/home']) {
    assert.equal(isAppNavItemActive(profile, path), false, path);
  }
});

test('active navigation items expose the current page to assistive technology', () => {
  assert.equal(navigation.getAppNavAriaCurrent(true), 'page');
  assert.equal(navigation.getAppNavAriaCurrent(false), undefined);
});

test('a note workspace supplies its own header; other Desk pages keep the shell header', () => {
  const { pageProvidesHeader } = navigation;
  assert.equal(pageProvidesHeader('/desk/00000000-0000-4000-8000-000000002100'), true);
  assert.equal(pageProvidesHeader('/desk/ws-1'), true);
  for (const path of ['/desk', '/desk/library', '/desk/preview', '/desk/ws-1/extra', '/home', '/progress', '/']) {
    assert.equal(pageProvidesHeader(path), false, path);
  }
});
