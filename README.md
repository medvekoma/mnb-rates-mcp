# mnb-rates-mcp

An MCP (Model Context Protocol) server that exposes official exchange rates from the **Magyar Nemzeti Bank (MNB)** — the National Bank of Hungary — as a tool callable by AI assistants.

## Features

- `get_mnb_rate` tool: returns the official HUF exchange rate for any MNB-supported currency on a given date
- Automatically falls back to the last available business day when the requested date is a weekend or public holiday
- Stateless HTTP transport (one server instance per request)
- Bearer token authentication

## Prerequisites

- Node.js 20+
- An `AUTH_SECRET` environment variable for securing the endpoint

## Setup

```bash
npm install
```

Create a `.env` file:

```env
AUTH_SECRET=your-secret-token
PORT=3000          # optional, default: 3000
```

## Running

**Development** (with hot reload):

```bash
npm run dev
```

**Production**:

```bash
npm run build
npm start
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/mcp` | MCP endpoint (requires `Authorization: Bearer <token>`) |
| `GET`  | `/health` | Health check |

Other methods on `/mcp` return `405 Method Not Allowed`.

## MCP Tool

### `get_mnb_rate`

Returns the official MNB exchange rate of a foreign currency in HUF for a given date. The tool is read-only.

**Input:**

| Parameter  | Type   | Description |
|------------|--------|-------------|
| `currency` | string | Three-letter ISO 4217 code of the foreign currency (e.g. `USD`, `EUR`, `GBP`). Case-insensitive, not `HUF` |
| `date`     | string | Date in `YYYY-MM-DD` format, not later than the current date in Hungary (Europe/Budapest) |

**Output example:**

The tool returns structured content that matches its output schema, and the same JSON as text.

```json
{
  "currency": "USD",
  "requestedDate": "2024-01-15",
  "rateDate": "2024-01-15",
  "rate": 358.42,
  "unit": 1
}
```

| Field           | Type   | Description |
|-----------------|--------|-------------|
| `currency`      | string | ISO 4217 code of the foreign currency |
| `requestedDate` | string | The date that was asked for |
| `rateDate`      | string | The day the rate belongs to |
| `rate`          | number | Price of `unit` units of the currency in HUF |
| `unit`          | number | Number of currency units the rate is quoted for |

MNB publishes rates on business days only. For a weekend, holiday or not-yet-published day, the latest earlier rate (up to 7 days back) is returned, so `rateDate` differs from `requestedDate`.

Some currencies are quoted per 100 units (e.g. `JPY`), so 1 unit of the currency is `rate / unit` HUF.

## Public Instance

A hosted instance is available at:

```
https://mnb-rates.medvekoma.net/mcp
```

It is secured with a Bearer token. To request access, please [open an issue](../../issues) or contact the maintainer.

## Connecting to Claude

Add the following to your MCP client config (e.g. `.mcp.json`):

```json
{
  "mcpServers": {
    "mnb-rates": {
      "type": "http",
      "url": "https://mnb-rates.medvekoma.net/mcp",
      "headers": {
        "Authorization": "Bearer <your-token>"
      }
    }
  }
}
```

For self-hosting, replace the URL with `http://localhost:3000/mcp` and set your own `AUTH_SECRET`.

## License

MIT — see [LICENSE](LICENSE).
