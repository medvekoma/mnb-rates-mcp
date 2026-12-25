import { INSTRUCTIONS } from './server.js';

const README_URL = 'https://github.com/medvekoma/mnb-rates-mcp';

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderDocsPage(baseUrl: string): string {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MNB rates MCP server</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 1rem/1.6 system-ui, sans-serif; max-width: 36rem; margin: 0 auto; padding: 3rem 1rem; }
  h1 { font-size: 1.6rem; line-height: 1.25; }
  pre { padding: .8rem 1rem; border: 1px solid #8886; border-radius: 8px; overflow-x: auto; user-select: all; }
</style>
<h1>Official Hungarian exchange rates for your AI assistant</h1>
<p>${escapeHtml(INSTRUCTIONS)}</p>
<p>MCP server address:</p>
<pre>${escapeHtml(`${baseUrl}/mcp`)}</pre>
<p><a href="${README_URL}">Setup instructions on GitHub →</a></p>
</html>
`;
}
