import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveDeskStorageMode } from '../features/desk/storage/mode.ts';

test('Desk and its workspace paths select local notes by default', () => {
  for (const pathname of ['/desk', '/desk/', '/desk/local-note', '/desk/local-note/']) {
    assert.equal(resolveDeskStorageMode(pathname, ''), 'local', pathname);
  }
  assert.equal(resolveDeskStorageMode('/desk/local-note', '?tab=quiz&storage=local'), 'local');
});

test('an unambiguous exact hosted selection keeps cloud auth enabled', () => {
  for (const pathname of ['/desk', '/desk/local-note']) {
    assert.equal(resolveDeskStorageMode(pathname, '?storage=hosted'), 'hosted');
    assert.equal(resolveDeskStorageMode(pathname, 'tab=note&storage=%68osted'), 'hosted');
  }
});

test('malformed and repeated storage values never select a hosted data adapter', () => {
  for (const search of ['?storage=', '?storage=HOSTED', '?storage=hosted%20', '?storage=other', '?storage=hosted&storage=local', '?storage=hosted&storage=hosted', '?storage=%ZZ']) {
    assert.equal(resolveDeskStorageMode('/desk', search), 'local', search);
  }
});

test('the offline entry stays local regardless of storage query', () => {
  assert.equal(resolveDeskStorageMode('/offline/desk', ''), 'local');
  assert.equal(resolveDeskStorageMode('/offline/desk/', '?storage=hosted'), 'local');
});

test('Progress reads only this device, so it is local without an account; nothing below it is', () => {
  assert.equal(resolveDeskStorageMode('/progress', ''), 'local');
  assert.equal(resolveDeskStorageMode('/progress/', '?storage=hosted'), 'local');
  assert.equal(resolveDeskStorageMode('/progress/extra', ''), null);
  assert.equal(resolveDeskStorageMode('/progressive', ''), null);
});

test('API paths and unrelated routes cannot acquire the local auth exemption', () => {
  for (const pathname of ['/', '/home', '/library', '/profile', '/desktop', '/deskish/x', '/api/workspaces', '/api/sources/id', '/offline/desk/unknown']) {
    assert.equal(resolveDeskStorageMode(pathname, '?storage=local'), null, pathname);
  }
  assert.equal(resolveDeskStorageMode(null, ''), null);
  assert.equal(resolveDeskStorageMode('/desk', null), null);
});
