const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderDocsPage(baseUrl: string): string {
  const mcpUrl = escapeHtml(`${baseUrl}/mcp`);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MNB rates MCP server</title>
<style>
  :root { --bg: #fff; --fg: #1c1c1e; --muted: #6b6b70; --code: #f2f2f5; --line: #dcdce0; --accent: #0b5fff; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #151517; --fg: #ececf0; --muted: #9a9aa2; --code: #232327; --line: #38383e; --accent: #7aa7ff; }
  }
  body { background: var(--bg); color: var(--fg); font: 16px/1.55 system-ui, sans-serif; margin: 0; }
  main { max-width: 44rem; margin: 0 auto; padding: 2rem 16px 4rem; }
  h1 { font-size: 1.6rem; margin-bottom: .25rem; }
  h2 { font-size: 1.15rem; margin-top: 2.2rem; }
  p.lead { color: var(--muted); margin-top: 0; }
  code, pre { background: var(--code); border-radius: 6px; font: 14px/1.5 ui-monospace, Menlo, monospace; }
  code { padding: .1em .35em; }
  pre { padding: .8rem 1rem; overflow-x: auto; }
  pre code { padding: 0; background: none; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid var(--line); padding: .45rem .6rem; text-align: left; vertical-align: top; }
  a { color: var(--accent); }
</style>
</head>
<body>
<main>
<h1>MNB rates MCP server</h1>
<p class="lead">Official exchange rates of the Magyar Nemzeti Bank (the Hungarian central bank), as a tool for AI assistants.</p>

<p>The server has one tool, <code>get_mnb_rate</code>. Give it a currency code and a date, and it returns the official HUF rate for that day. For weekends and holidays it returns the latest earlier rate, up to 7 days back. Try asking your assistant: <em>"What was the official MNB rate for USD on 2025-03-14?"</em></p>

<h2>1. Get a token</h2>
<p>Access is by invitation. Ask the person who shared this link for your personal token. Treat it like a password.</p>

<h2>2. Store it in an environment variable</h2>
<p>Keep the token out of config files and shell history by putting it in an environment variable called <code>MNB_AUTH_SECRET</code>. The examples below refer to it by that name.</p>
<pre><code># macOS / Linux: add to ~/.zshrc or ~/.bashrc, then open a new terminal
export MNB_AUTH_SECRET="&lt;your-token&gt;"

# Windows PowerShell (applies to new terminals)
setx MNB_AUTH_SECRET "&lt;your-token&gt;"</code></pre>

<h2>3. Connect your client</h2>
<p>The server address is:</p>
<pre><code>${mcpUrl}</code></pre>

<h3>Claude Code</h3>
<pre><code>claude mcp add --transport http mnb-rates ${mcpUrl} --header 'Authorization: Bearer \${MNB_AUTH_SECRET}'</code></pre>
<p>Keep the single quotes. They stop your shell from expanding the variable, so Claude Code stores the reference and reads <code>MNB_AUTH_SECRET</code> each time it starts. Start Claude Code from a terminal where the variable is set.</p>

<h3>claude.ai and Claude Desktop</h3>
<p>Go to Settings, then Connectors, and add a custom connector with the address above. These apps can't read environment variables, so paste the value of <code>MNB_AUTH_SECRET</code> into whichever field the dialog offers:</p>
<table>
<tr><th>The dialog shows</th><th>What to enter</th></tr>
<tr><td><strong>API key</strong>, with <em>Send as: Authorization: Bearer</em></td><td>The token alone</td></tr>
<tr><td><strong>Request headers</strong> (maybe under <em>Advanced</em>)</td><td>Header <code>Authorization</code>, value <code>Bearer </code> followed by the token, including the word <code>Bearer</code></td></tr>
</table>

<h3>Other clients</h3>
<p>Any client that supports remote (streamable HTTP) MCP servers and custom headers works. In a <code>.mcp.json</code> for Claude Code, <code>\${MNB_AUTH_SECRET}</code> is replaced with the variable's value. Other clients may use a different syntax or need the token pasted in.</p>
<pre><code>{
  "mcpServers": {
    "mnb-rates": {
      "type": "http",
      "url": "${mcpUrl}",
      "headers": { "Authorization": "Bearer \${MNB_AUTH_SECRET}" }
    }
  }
}</code></pre>

<h2>4. Check it works</h2>
<p>macOS / Linux:</p>
<pre><code>curl -s ${mcpUrl} \\
  -H "Authorization: Bearer $MNB_AUTH_SECRET" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'</code></pre>
<p>Windows PowerShell:</p>
<pre><code>Invoke-RestMethod -Method Post -Uri '${mcpUrl}' \`
  -Headers @{ Authorization = "Bearer $env:MNB_AUTH_SECRET"; Accept = 'application/json, text/event-stream' } \`
  -ContentType 'application/json' \`
  -Body '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'</code></pre>
<p>A <code>401</code> means the token is wrong or missing. Opening the address in a browser always shows an error, because MCP clients only use <code>POST</code>.</p>

<h2>Tool reference</h2>
<table>
<tr><th>Parameter</th><th>Description</th></tr>
<tr><td><code>currency</code></td><td>Three-letter ISO 4217 code, such as <code>USD</code> or <code>EUR</code>. Not <code>HUF</code>.</td></tr>
<tr><td><code>date</code></td><td><code>YYYY-MM-DD</code>, not later than today's date in Hungary.</td></tr>
</table>
<p>The result has <code>currency</code>, <code>requestedDate</code>, <code>rateDate</code>, <code>rate</code> and <code>unit</code>. Some currencies, such as JPY, are quoted per 100 units, so one unit costs <code>rate / unit</code> HUF.</p>
</main>
</body>
</html>
`;
}
