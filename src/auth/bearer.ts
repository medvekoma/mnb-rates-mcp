import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

// Hashing gives equal-length inputs, which timingSafeEqual requires
function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

// AUTH_TOKENS is a comma-separated list of tokens, one per user (a single token also works)
export function parseTokens(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const tokens = parseTokens(process.env.AUTH_TOKENS);
  if (tokens.length === 0) {
    res.status(500).json({ error: 'AUTH_TOKENS is not configured' });
    return;
  }

  const authHeader = req.headers.authorization ?? '';
  // The scheme name is case-insensitive (RFC 9110)
  const token = /^Bearer +(.+)$/i.exec(authHeader)?.[1] ?? '';

  // Checks every token, so the time taken does not reveal which one matched
  const hash = sha256(token);
  const valid = tokens.reduce((found, t) => timingSafeEqual(hash, sha256(t)) || found, false);

  if (!token || !valid) {
    res.status(401).json({
      error: 'Invalid or missing Bearer token',
      docs: publicUrl() + '/',
    });
    return;
  }

  next();
}

// Never taken from request headers: clients can forge them, and users send their token to this address
export function publicUrl(): string {
  const configured = process.env.PUBLIC_URL?.trim();
  if (!configured) return `http://localhost:${process.env.PORT || 3000}`;
  if (!/^https?:\/\//i.test(configured) || !URL.canParse(configured)) {
    throw new Error('PUBLIC_URL must be an http(s) address');
  }
  return configured.replace(/\/+$/, '');
}
