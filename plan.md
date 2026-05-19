# Tax Assistant MCP Server — Plan

## Goal

A TypeScript/Node.js MCP server that assists with Hungarian tax declaration and payment,
starting with official MNB (Magyar Nemzeti Bank) currency exchange rates.

---

## Phase 1: MNB Currency Rates

### What it does
Exposes an MCP tool `get_mnb_rate` that returns the official MNB exchange rate
for a given currency code (e.g. `USD`, `EUR`) and date.

### MNB API
- MNB publishes rates via a **SOAP/XML web service**
- WSDL: `http://www.mnb.hu/arfolyamok.asmx?WSDL`
- Key operation: `GetExchangeRates(startDate, endDate, currencyNames)` → XML
- Rates are published on business days; for weekends/holidays the last valid rate applies

### MCP Tool: `get_mnb_rate`
Input:
- `currency` — ISO 4217 code, e.g. `"USD"`
- `date` — ISO 8601 date string, e.g. `"2025-03-15"`

Output:
- `rate` — exchange rate (HUF per 1 unit of foreign currency)
- `unit` — unit multiplier (e.g. 100 for JPY)
- `date` — the actual rate date used (may differ from requested if weekend/holiday)

### Edge cases to handle
- Weekend / public holiday → return last valid business day rate
- Currency not found → clear error message
- Future date → error
- MNB service unavailable → error with retry hint

---

## Phase 2: Additional Integrations (Future)

- **Tax calculation** — compute taxable income from foreign dividends/capital gains in HUF
- **NAV integration** — Hungarian tax authority (eSZJA) pre-filled return data
- **Brokerage account** — separate git repo + separate MCP server (different domain, deployment lifecycle, and likely different auth/security requirements)

---

## Project Structure

```
tax-assistant/
├── src/
│   ├── index.ts          # MCP server entry point (HTTP)
│   ├── auth/
│   │   └── google.ts     # Google OAuth + email whitelist middleware
│   ├── tools/
│   │   └── mnb-rate.ts   # get_mnb_rate tool implementation
│   └── clients/
│       └── mnb.ts        # MNB SOAP client wrapper
├── package.json
├── tsconfig.json
└── plan.md
```

---

## Tech Stack

| Concern        | Choice                                          |
|----------------|-------------------------------------------------|
| Runtime        | Node.js 20+                                     |
| Language       | TypeScript (strict mode)                        |
| MCP SDK        | `@modelcontextprotocol/sdk`                     |
| HTTP transport | MCP Streamable HTTP (`/mcp` endpoint)           |
| SOAP client    | `soap` npm package                              |
| Auth           | Google OAuth 2.0 — ID token verified per request |
| Authorization  | Email whitelist in env var / config file        |
| Build          | `tsc`; `tsx` for dev                            |

---

## Auth Flow

1. Client obtains a Google ID token (OAuth 2.0)
2. Token sent as `Authorization: Bearer <id_token>` on every MCP request
3. Server verifies token with Google's public keys
4. Server checks token's `email` claim against the whitelist
5. Reject with 401/403 if invalid or not on whitelist

---

## Deployment Notes — Hostinger Business Plan

- **Node.js app manager** in hPanel sets the entry point, Node version, and env vars
- **Process manager**: Hostinger runs the app via its own supervisor (keep-alive built in)
- **Port**: Hostinger assigns a port; app reads it from `process.env.PORT`
- **HTTPS**: Hostinger handles SSL termination (Let's Encrypt via hPanel) — app speaks plain HTTP internally
- **Deploy**: push to server via SSH + Git, restart app in hPanel after each deploy
- **Env vars**: set `ALLOWED_EMAILS` and Google OAuth credentials in hPanel's env var UI
