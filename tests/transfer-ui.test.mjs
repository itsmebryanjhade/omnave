import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { describeTransfer, formatSize } from '../features/desk/transfer/transferRules.ts';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const MiB = 1024 * 1024;

test('sizes and transfer descriptions are short and plain', () => {
  assert.equal(formatSize(900), '900 B');
  assert.equal(formatSize(6449), '6.3 KB');
  assert.equal(formatSize(5 * MiB), '5.0 MB');
  const base = { workspaceCount: 2, originalCount: 1, includesHistory: true, sizeBytes: 6449 };
  assert.equal(describeTransfer(base), '2 items · 1 original document · 6.3 KB · with study history');
  assert.equal(describeTransfer({ ...base, workspaceCount: 1, originalCount: 0, includesHistory: false }), '1 item · 6.3 KB');
  assert.equal(describeTransfer({ ...base, originalCount: 3 }), '2 items · 3 original documents · 6.3 KB · with study history');
});

test('the send panel shows the notice, asks to confirm, and shows progress with cancel; nothing is sent on its own', async () => {
  const panel = await read('../features/desk/components/TransferSendPanel.tsx');
  for (const needle of ['TRANSFER_NOTICE', 'Send to my account', 'Send now', 'role="progressbar"', 'AbortController', 'Cancel', 'role="alert"', 'expiryText']) {
    assert.ok(panel.includes(needle), `missing ${needle}`);
  }
  assert.doesNotMatch(panel, /useEffect/, 'no effect may send or fetch');
  const sendCalls = panel.split('sendTransfer(').length - 1;
  assert.equal(sendCalls, 1, 'one call site, behind the confirm button');
  assert.match(panel, /disabled=\{[^}]*exported/);
});

test('the inbox fetches only when asked, and every download and delete is a button press', async () => {
  const panel = await read('../features/desk/components/TransferInboxPanel.tsx');
  for (const needle of ['Fetch from my account', 'Download and preview', 'Delete now', 'describeTransfer', 'expiryText', 'downloadTransfer', 'deleteTransfer', 'role="progressbar"', 'Cancel', 'UNAUTHENTICATED', 'Sign In']) {
    assert.ok(panel.includes(needle), `missing ${needle}`);
  }
  assert.doesNotMatch(panel, /useEffect/, 'listing must not run on mount');
  assert.match(panel, /aria-live|role="status"/);
});

test('account transfer sits behind one explicit control, so the local Library makes no request on its own', async () => {
  const wrapper = await read('../features/desk/components/AccountTransferPanel.tsx');
  assert.match(wrapper, /aria-expanded=\{open\}/);
  assert.match(wrapper, /min-h-11|PILL_SECONDARY/); // 44 px tap target, directly or through the shared pill
  assert.match(wrapper, /TransferSendPanel/);
  assert.match(wrapper, /TransferInboxPanel/);
  assert.match(wrapper, /PortableImportPanel/);
  assert.match(wrapper, /hideChooser/);
  assert.match(wrapper, /open &&/);
  assert.doesNotMatch(wrapper, /useEffect/);
  const view = await read('../features/desk/components/LocalLibraryView.tsx');
  assert.match(view, /AccountTransferPanel/);
  assert.match(view, /onExported=/);
});

test('the shared import preview accepts a verified download and offers to delete the transfer afterwards', async () => {
  const importPanel = await read('../features/desk/components/PortableImportPanel.tsx');
  assert.match(importPanel, /handleRef\?:/);
  assert.match(importPanel, /open\(blob: Blob, fileName: string\)/);
  assert.match(importPanel, /hideChooser\?:/);
  assert.match(importPanel, /onImported: \(result: ImportResult\) => void/);
  const exportControls = await read('../features/desk/components/PortableExportControls.tsx');
  assert.match(exportControls, /onExported\?:/);
  const inbox = await read('../features/desk/components/TransferInboxPanel.tsx');
  assert.match(inbox, /Delete from my account/);
});
