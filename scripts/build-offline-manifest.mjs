// Derives the offline shell asset list from the real Next build output (run after `next build`).
// Output: public/offline-assets.json -> { version, shellUrl, assets }.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SHELL_URL = '/offline/desk';
const decode = (s) => s.replace(/&amp;/g, '&');

function readClientManifest(distDir, shellUrl) {
  const file = path.join(distDir, 'server/app', shellUrl, 'page_client-reference-manifest.js');
  if (!fs.existsSync(file)) return { chunks: [], css: [] };
  const sandbox = {};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  const manifest = sandbox.__RSC_MANIFEST?.[`${shellUrl}/page`];
  const chunks = new Set();
  for (const entry of Object.values(manifest?.clientModules ?? {})) {
    for (const chunk of entry.chunks ?? []) if (/^static\/.+\.(js|css)$/.test(chunk)) chunks.add(`/_next/${chunk}`);
  }
  const css = Object.values(manifest?.entryCSSFiles ?? {}).flat().map((f) => `/_next/${f.path}`);
  return { chunks: [...chunks], css };
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

export function buildOfflineManifest({ distDir = '.next', shellUrl = SHELL_URL } = {}) {
  const htmlFile = path.join(distDir, 'server/app', `${shellUrl}.html`);
  if (!fs.existsSync(htmlFile)) throw new Error(`${htmlFile} not found: the shell page must be statically rendered by a production build.`);
  const html = fs.readFileSync(htmlFile, 'utf8');
  const assets = new Set(['/~offline', '/manifest.webmanifest', '/icon.png', '/omnave.png']);
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    const u = decode(url);
    if (/^\/(_next\/|[^/]+\.(png|ico|webmanifest)$)/.test(u)) assets.add(u);
  }
  const { chunks, css } = readClientManifest(distDir, shellUrl);
  chunks.concat(css).forEach((u) => assets.add(u));
  // Worker chunks, lazy chunks, fonts and wasm are not visible in the page's own manifests (a worker or a dynamic
  // import is only named inside another chunk), so list everything the build emitted for the browser.
  // shortcut: this caches the whole client bundle (a few MiB today); narrow it if the app grows far beyond that.
  const staticDir = path.join(distDir, 'static');
  for (const folder of ['chunks', 'css', 'media']) {
    for (const file of listFiles(path.join(staticDir, folder))) {
      if (file.endsWith('.map')) continue;
      assets.add(`/_next/static/${path.relative(staticDir, file).split(path.sep).join('/')}`);
    }
  }

  const sorted = [...assets].sort();
  const buildId = fs.readFileSync(path.join(distDir, 'BUILD_ID'), 'utf8').trim();
  const version = `${buildId}-${createHash('sha1').update(sorted.join('\n')).digest('hex').slice(0, 8)}`;
  return { version, shellUrl, assets: sorted };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const manifest = buildOfflineManifest({ distDir: path.join(root, '.next') });
  fs.writeFileSync(path.join(root, 'public/offline-assets.json'), JSON.stringify(manifest, null, 2));
  console.log(`offline-assets.json: ${manifest.assets.length} assets, version ${manifest.version}`);
}
