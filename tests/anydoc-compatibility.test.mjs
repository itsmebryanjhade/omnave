import assert from 'node:assert/strict';
import test from 'node:test';
import { toMarkdownBytes } from '@firecrawl/anydoc';

test('AnyDoc converts CSV bytes to Markdown using the Node binding', async () => {
  const markdown = await toMarkdownBytes(
    Buffer.from('Term,Meaning\nATP,Cellular energy\n'),
    'csv',
  );

  assert.match(markdown, /Term/);
  assert.match(markdown, /ATP/);
  assert.match(markdown, /Cellular energy/);
  assert.match(markdown, /\|/);
});
