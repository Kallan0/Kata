import { NextFunction, Request, Response } from 'express';

interface RateLimitOptions {
  windowMs: number;
  maxAttempts: number;
  message: string;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Creates an in-memory fixed-window rate-limiting middleware with a reset hook for tests.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, RateLimitBucket>();

  function middleware(req: Request, res: Response, next: NextFunction): void {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = store.get(key);

    if (!bucket || bucket.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (bucket.count >= options.maxAttempts) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: options.message });
      return;
    }

    bucket.count += 1;
    next();
  }

  function reset(): void {
    store.clear();
  }

  return { middleware, reset };
}

export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
  message: 'Too many login attempts. Please try again later.',
});
