import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Config } from '../config.js';

// Hashing gives equal-length inputs, which timingSafeEqual requires
function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function authMiddleware({ tokens, publicUrl }: Config): RequestHandler {
  const hashes = tokens.map(sha256);

  return (req, res, next) => {
    // The scheme name is case-insensitive (RFC 9110)
    const token = /^Bearer +(.+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? '';

    // Checks every token, so the time taken does not reveal which one matched
    const hash = sha256(token);
    const valid = hashes.reduce((found, h) => timingSafeEqual(hash, h) || found, false);

    if (!token || !valid) {
      res.status(401).json({ error: 'Invalid or missing Bearer token', docs: `${publicUrl}/` });
      return;
    }

    next();
  };
}
