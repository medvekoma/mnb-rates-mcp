import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDocsPage } from '../src/docs';

test('docs page shows the MCP URL and escapes it', () => {
  const html = renderDocsPage('https://mnb.example');
  assert.match(html, /https:\/\/mnb\.example\/mcp/);
  assert.match(html, /Authorization: Bearer/);

  assert.doesNotMatch(renderDocsPage('https://x"><script>'), /<script>/);
});
