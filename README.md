# Official Hungarian exchange rates for your AI assistant

Ask your assistant what a currency was worth in forints on a given day, and get the official rate of the **Magyar Nemzeti Bank (MNB)**, the central bank of Hungary. This is an MCP (Model Context Protocol) server, so it works with Claude and other MCP clients. It is an independent project, not affiliated with or endorsed by MNB.

## What you can do

- **Ask in plain language:** "What was the official MNB rate for USD on 2025-03-14?"
- **Get the official figure:** the rate Hungarian accounting and tax calculations use, not a live market rate.
- **Ask about any day:** for a weekend or holiday you get the latest earlier rate, and you see which day it is from.
- **Use any currency MNB publishes,** such as EUR, USD, GBP or JPY.

The server provides one read-only tool, `get_mnb_rate`.

## Getting started

A hosted server is ready to use at:

```
https://mnb-rates.medvekoma.net/mcp
```

### 1. Get a token

Access needs a personal token. To request one, contact the maintainer through their [GitHub profile](https://github.com/medvekoma). Treat it like a password.

### 2. Store the token

Store it in an environment variable. On macOS or Linux, add this line to `~/.zshrc` or `~/.bashrc`, then open a new terminal:

```bash
export MNB_AUTH_SECRET="<your-token>"
```

On Windows, run this in PowerShell (it applies to new terminals):

```powershell
setx MNB_AUTH_SECRET "<your-token>"
```

### 3. Connect your client

#### Claude Code

Keep the single quotes, so the variable is read when Claude Code starts instead of being stored. In Windows PowerShell, replace each trailing `\` with a backtick:

```bash
claude mcp add --transport http \
  mnb-rates https://mnb-rates.medvekoma.net/mcp \
  --header 'Authorization: Bearer ${MNB_AUTH_SECRET}'
```

#### claude.ai and Claude Desktop

Add a custom connector with the URL above. If the
dialog has an *API key* field (sent as `Authorization: Bearer`), paste the token alone.
If it has *Request headers*, add `Authorization` with the value `Bearer <your-token>`.
These apps cannot read environment variables.

#### Other clients

Add the following to your MCP client config (e.g. `.mcp.json`):

```json
{
  "mcpServers": {
    "mnb-rates": {
      "type": "http",
      "url": "https://mnb-rates.medvekoma.net/mcp",
      "headers": {
        "Authorization": "Bearer ${MNB_AUTH_SECRET}"
      }
    }
  }
}
```

### 4. Check it works

These commands list the server's tools. A successful response includes `get_mnb_rate`.

macOS / Linux:

```bash
curl -s https://mnb-rates.medvekoma.net/mcp \
  -H "Authorization: Bearer $MNB_AUTH_SECRET" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri 'https://mnb-rates.medvekoma.net/mcp' `
  -Headers @{ Authorization = "Bearer $env:MNB_AUTH_SECRET"; Accept = 'application/json, text/event-stream' } `
  -ContentType 'application/json' `
  -Body '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

A `401` means the token is wrong or missing. Opening the `/mcp` address in a browser shows an error, because MCP clients only use `POST`.

## Running your own server

### Prerequisites

- Node.js 20+

### Setup

```bash
git clone https://github.com/medvekoma/mnb-rates-mcp.git
cd mnb-rates-mcp
npm install
```

Copy the example settings file:

```bash
cp .env.example .env
```

Then replace the placeholder values of `AUTH_TOKENS` in `.env` with your own tokens. `PORT` is optional and defaults to `3000`.

`AUTH_TOKENS` is a comma-separated list of tokens, one per user (a single token also
works). Remove a token from the list (then restart) to revoke that user without affecting
the others.
Tokens must be random, never based on a user's name. Generate each one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`PUBLIC_URL` is the address users connect to, shown on the page at `/` and in error
responses. It defaults to `http://localhost:<PORT>`, which suits local use. A public
server must set it to its `https://` address.

### Running

**Development** (with hot reload):

```bash
npm run dev
```

**Production**:

```bash
npm run build
npm start
```

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/` | Short description (HTML) with the MCP URL and a link to this README |
| `POST` | `/mcp` | MCP endpoint (requires `Authorization: Bearer <token>`) |
| `GET`  | `/health` | Health check |

Other methods on `/mcp` return `405 Method Not Allowed`. Both that response and the
`401` for a bad token include a `docs` link to the page at `/`.

### Connecting to your server

Follow [Getting started](#getting-started), using one of the tokens from your `AUTH_TOKENS` and replacing the URL with `http://localhost:3000/mcp`, or with your public address followed by `/mcp`. claude.ai can't reach `localhost`, so it needs a public server.

## License

MIT — see [LICENSE](LICENSE).
