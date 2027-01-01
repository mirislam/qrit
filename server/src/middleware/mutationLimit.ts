import type { RequestHandler } from 'express';

// One process owns this store. Use a shared counter before scaling horizontally.
export function mutationLimit(limit = 90, period = 60_000): RequestHandler {
  const buckets = new Map<string, { end: number; count: number }>();
  let sweepAt = 0;
  return (req, res, next) => {
    if (!['POST', 'DELETE'].includes(req.method) && !/\/download\/?$/i.test(req.path)) {
      next();
      return;
    }
    const now = Date.now();
    if (now >= sweepAt) {
      for (const [key, bucket] of buckets) if (bucket.end <= now) buckets.delete(key);
      sweepAt = now + period;
    }
    const uid = req.user!.uid;
    let bucket = buckets.get(uid);
    if (!bucket || bucket.end <= now) {
      bucket = { end: now + period, count: 0 };
      buckets.set(uid, bucket);
    }
    if (++bucket.count > limit) {
      res.set('Retry-After', String(Math.ceil((bucket.end - now) / 1000)));
      res.status(429).json({ error: 'Too many account changes. Try again in a minute.' });
      return;
    }
    next();
  };
}
