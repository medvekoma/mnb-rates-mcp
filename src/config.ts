export interface Config {
  port: number;
  /** Address users connect to, without a trailing slash */
  publicUrl: string;
  /** One token per user */
  tokens: string[];
}

// AUTH_TOKENS is a comma-separated list of tokens, one per user (a single token also works)
function parseTokens(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
}

// Never taken from request headers: clients can forge them, and users send their token to this address
function parsePublicUrl(raw: string | undefined, port: number): string {
  const configured = raw?.trim();
  if (!configured) return `http://localhost:${port}`;
  if (!/^https?:\/\//i.test(configured) || !URL.canParse(configured)) {
    throw new Error('PUBLIC_URL must be an http(s) address');
  }
  return configured.replace(/\/+$/, '');
}

// Throws on a missing or invalid setting, so the server fails at startup and not on a request
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = parseInt(env.PORT || '3000', 10);
  const tokens = parseTokens(env.AUTH_TOKENS);
  if (tokens.length === 0) {
    throw new Error('AUTH_TOKENS must hold at least one token');
  }
  return { port, publicUrl: parsePublicUrl(env.PUBLIC_URL, port), tokens };
}
