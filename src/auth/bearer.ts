import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

// Hashing gives equal-length inputs, which timingSafeEqual requires
function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'AUTH_SECRET is not configured' });
    return;
  }

  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  if (!token || !timingSafeEqual(sha256(token), sha256(secret))) {
    res.status(401).json({ error: 'Invalid or missing Bearer token' });
    return;
  }

  next();
}
