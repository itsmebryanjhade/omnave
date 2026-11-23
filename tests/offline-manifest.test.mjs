import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildOfflineManifest } from '../scripts/build-offline-manifest.mjs';

function fakeBuild() {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'omnave-dist-'));
  const write = (rel, content = 'x') => {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), content);
  };
  write('BUILD_ID', 'build123');
  write('server/app/offline/desk.html', '<html><script src="/_next/static/chunks/main-aaa.js"></script><link href="/_next/static/css/app.css" rel="stylesheet"/><img src="/_next/image?url=%2Ficon.png&amp;w=64&amp;q=75"/></html>');
  write('static/chunks/main-aaa.js');
  write('static/chunks/2189.worker.js', 'converter worker chunk loaded only by new Worker(...)');
  write('static/chunks/lazy-bbb.js');
  write('static/chunks/main-aaa.js.map');
  write('static/css/app.css');
  write('static/media/anydoc_wasm_bg.717a.wasm');
  write('static/media/font.woff2');
  write('static/build123/_buildManifest.js');
  return dist;
}

test('the manifest lists scripts, styles, fonts and wasm, including worker and lazy chunks no page references', () => {
  const manifest = buildOfflineManifest({ distDir: fakeBuild() });
  for (const asset of [
    '/_next/static/chunks/main-aaa.js', '/_next/static/css/app.css', '/_next/image?url=%2Ficon.png&w=64&q=75',
    '/_next/static/chunks/2189.worker.js', '/_next/static/chunks/lazy-bbb.js',
    '/_next/static/media/anydoc_wasm_bg.717a.wasm', '/_next/static/media/font.woff2',
  ]) assert.ok(manifest.assets.includes(asset), asset);
});

test('source maps and other build bookkeeping are not cached, and assets are unique and sorted', () => {
  const manifest = buildOfflineManifest({ distDir: fakeBuild() });
  assert.ok(!manifest.assets.some((a) => a.endsWith('.map')));
  assert.ok(!manifest.assets.some((a) => a.includes('_buildManifest')));
  assert.deepEqual(manifest.assets, [...new Set(manifest.assets)].sort());
  assert.equal(manifest.shellUrl, '/offline/desk');
});

test('the version changes whenever the asset set changes', () => {
  const a = fakeBuild();
  const b = fakeBuild();
  fs.writeFileSync(path.join(b, 'static/chunks/extra-ccc.js'), 'x');
  assert.notEqual(buildOfflineManifest({ distDir: a }).version, buildOfflineManifest({ distDir: b }).version);
});

test('a build without the statically rendered shell page is rejected instead of producing an empty manifest', () => {
  const dist = fakeBuild();
  fs.rmSync(path.join(dist, 'server/app/offline/desk.html'));
  assert.throws(() => buildOfflineManifest({ distDir: dist }), /statically rendered/);
});
