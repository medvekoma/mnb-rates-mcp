import type { Request, Response, NextFunction } from 'express';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'AUTH_SECRET is not configured' });
    return;
  }

  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  if (!token || token !== secret) {
    res.status(401).json({ error: 'Invalid or missing Bearer token' });
    return;
  }

  next();
}
