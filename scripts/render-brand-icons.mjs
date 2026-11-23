// Renders the Omnave mark (components/brand/omnaveMark.ts) into the raster icons in public/, using a local
// Chromium browser over the DevTools protocol, so no image library is needed.
// Usage: node scripts/render-brand-icons.mjs   (BROWSER=<path to chrome/msedge> to pick a browser)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markSvg } from '../components/brand/omnaveMark.ts';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DARK = '#1F1B2E'; // --ux-ink: a dark tile makes the purple, rose and orange mark stand out on any wallpaper
// The mark has empty margin inside its 48 px box; favicons crop it so the mark fills the tab icon.
const FAVICON_SCALE = 1.12;

// What to render: [file, size, svg options]. The app icon is maskable, so the books stay inside the 80% safe zone.
const TARGETS = [
  // Maskable: Android may crop to a circle (safe zone = the middle 80%), so the mark stays inside it.
  ['public/icon.png', 512, { background: DARK, scale: 0.72 }],
  // iPhone home screen: square with rounded corners and no circle crop, so the mark can be bigger.
  ['public/apple-touch-icon.png', 180, { background: DARK, scale: 0.86 }],
  ['public/omnave.png', 512, { scale: 0.92 }],
];
const FAVICON_SIZES = [16, 32, 48];

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = CANDIDATES.find((candidate) => existsSync(candidate));
if (!browser) throw new Error('No Chromium browser found. Set BROWSER to the path of Chrome or Edge.');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(path.join(tmpdir(), 'omnave-icons-'));
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
    if (!target) await sleep(250);
  }
  if (!target) throw new Error('The browser did not start.');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => { ws.onopen = resolve; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (message) => { const data = JSON.parse(message.data); pending.get(data.id)?.(data); };
  const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });

  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const render = async (size, options) => {
    await send('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false });
    const html = `<html><body style="margin:0;background:transparent">${markSvg({ size, ...options })}</body></html>`;
    await send('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` });
    await sleep(400);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: size, height: size, scale: 1 } });
    return Buffer.from(shot.result.data, 'base64');
  };

  for (const [file, size, options] of TARGETS) {
    writeFileSync(path.join(ROOT, file), await render(size, options));
    console.log('wrote', file);
  }

  // favicon.ico: transparent, enlarged mark at 16, 32 and 48 px, each stored as PNG.
  // Layout: 6-byte header, one 16-byte entry per image, then the images.
  const pngs = [];
  for (const size of FAVICON_SIZES) pngs.push(await render(size, { scale: FAVICON_SCALE }));
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach((png, i) => {
    const at = 6 + i * 16;
    header.writeUInt8(FAVICON_SIZES[i], at); header.writeUInt8(FAVICON_SIZES[i], at + 1);
    header.writeUInt16LE(1, at + 4); header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8); header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  writeFileSync(path.join(ROOT, 'public/favicon.ico'), Buffer.concat([header, ...pngs]));
  // A vector favicon stays crisp at any tab size and screen density.
  writeFileSync(path.join(ROOT, 'public/favicon.svg'), markSvg({ size: 48, scale: FAVICON_SCALE }));
  writeFileSync(path.join(ROOT, 'public/omnave-mark.svg'), markSvg({ size: 48 }));
  console.log('wrote public/favicon.ico (16/32/48), public/favicon.svg, public/omnave-mark.svg');
  ws.close();
} finally {
  proc.kill();
  await sleep(800);
  // The browser can hold its profile for a moment after exit; a leftover temp folder is harmless.
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* left in the temp dir */ }
}
