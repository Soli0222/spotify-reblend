import { NextFunction, Request, Response } from 'express';
import cors from 'cors';

type RateLimitBucket = {
    count: number;
    resetAt: number;
};

const buckets = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_BUCKETS = 10_000;
const RATE_LIMIT_CLEANUP_INTERVAL_MS = 30_000;

setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
            buckets.delete(key);
        }
    }
}, RATE_LIMIT_CLEANUP_INTERVAL_MS).unref();

export function createCorsMiddleware() {
    const configuredOrigins = (process.env.ALLOWED_ORIGINS || process.env.APP_ORIGIN || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    const developmentOrigins = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
    ];

    const allowedOrigins = new Set([
        ...configuredOrigins,
        ...(process.env.NODE_ENV === 'production' ? [] : developmentOrigins),
    ]);

    return cors((req, callback) => {
        const origin = req.headers.origin;
        const host = req.headers.host;
        const isSameHost =
            origin &&
            host &&
            (() => {
                try {
                    return new URL(origin).host === host;
                } catch {
                    return false;
                }
            })();

        callback(null, {
            credentials: true,
            origin: !origin || isSameHost || allowedOrigins.has(origin),
        });
    });
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
}

export function blockSensitivePaths(req: Request, res: Response, next: NextFunction): void {
    if (/(^|\/)\.[^/]+/.test(req.path)) {
        res.status(404).json({ error: 'Not found' });
        return;
    }
    next();
}

export function rateLimit(options: { windowMs: number; max: number; keyPrefix: string }) {
    return (req: Request, res: Response, next: NextFunction): void => {
        const now = Date.now();
        const ip = req.socket.remoteAddress || 'unknown';
        const key = `${options.keyPrefix}:${ip}`;
        const bucket = buckets.get(key);
        const activeBucket = bucket && bucket.resetAt > now ? bucket : undefined;

        // Do not evict active limits to make room for a new peer.
        const atCapacity = !bucket && buckets.size >= MAX_RATE_LIMIT_BUCKETS;
        if (atCapacity || (activeBucket && activeBucket.count >= options.max)) {
            res.status(429).json({ error: 'Too many requests' });
            return;
        }

        if (!activeBucket) {
            buckets.set(key, { count: 1, resetAt: now + options.windowMs });
        } else {
            activeBucket.count += 1;
        }

        next();
    };
}
