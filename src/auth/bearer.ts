import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

// Hashing gives equal-length inputs, which timingSafeEqual requires
function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

// AUTH_SECRET holds one token, or several separated by commas (one per user)
export function parseTokens(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const tokens = parseTokens(process.env.AUTH_SECRET);
  if (tokens.length === 0) {
    res.status(500).json({ error: 'AUTH_SECRET is not configured' });
    return;
  }

  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  // Checks every token, so the time taken does not reveal which one matched
  const hash = sha256(token);
  const valid = tokens.reduce((found, t) => timingSafeEqual(hash, sha256(t)) || found, false);

  if (!token || !valid) {
    res.status(401).json({
      error: 'Invalid or missing Bearer token',
      docs: publicUrl(req) + '/',
    });
    return;
  }

  next();
}

// PUBLIC_URL wins; otherwise it is built from the request, honouring a reverse proxy's headers
export function publicUrl(req: Request): string {
  const configured = process.env.PUBLIC_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = req.get('x-forwarded-proto')?.split(',')[0].trim() || req.protocol;
  const host = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host') || 'localhost';
  return `${proto}://${host}`;
}
