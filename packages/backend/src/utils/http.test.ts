import type { Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('rateLimit', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.useFakeTimers();
        vi.setSystemTime(0);
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
    });

    function request(
        limit: (req: Request, res: Response, next: () => void) => void,
        remoteAddress: string,
        forwardedFor?: string
    ) {
        const json = vi.fn();
        const status = vi.fn(() => ({ json }));
        const next = vi.fn();
        limit(
            {
                socket: { remoteAddress },
                headers: { 'x-forwarded-for': forwardedFor },
            } as unknown as Request,
            { status } as unknown as Response,
            next
        );
        if (next.mock.calls.length > 0) {
            expect(status).not.toHaveBeenCalled();
            return 200;
        }
        expect(status).toHaveBeenCalledWith(429);
        expect(json).toHaveBeenCalledWith({ error: 'Too many requests' });
        return 429;
    }

    it('limits by socket peer and keeps route limits separate', async () => {
        const { rateLimit } = await import('./http');
        const options = { max: 1, windowMs: 60_000, keyPrefix: 'api' };
        const api = rateLimit(options);
        const sameRoute = rateLimit(options);
        const callback = rateLimit({ ...options, keyPrefix: 'callback' });

        expect(request(api, '192.0.2.1', '198.51.100.1')).toBe(200);
        expect(request(sameRoute, '192.0.2.1', '198.51.100.2')).toBe(429);
        expect(request(api, '192.0.2.2', '198.51.100.1')).toBe(200);
        expect(request(callback, '192.0.2.1')).toBe(200);
        vi.advanceTimersByTime(60_000);
        expect(request(api, '192.0.2.1')).toBe(200);
    });

    it('rejects new entries at capacity without evicting live buckets, then reclaims expired entries', async () => {
        const { rateLimit } = await import('./http');
        const limit = rateLimit({ max: 2, windowMs: 60_000, keyPrefix: 'api' });
        const firstPeer = '2001:db8::1';
        expect(request(limit, firstPeer)).toBe(200);

        for (let i = 2; i <= 10_000; i++) {
            expect(request(limit, `2001:db8::${i.toString(16)}`)).toBe(200);
        }

        const newPeer = '2001:db8:1::1';
        expect(request(limit, newPeer)).toBe(429);
        expect(request(limit, firstPeer)).toBe(200);
        expect(request(limit, firstPeer)).toBe(429);

        vi.advanceTimersByTime(60_000);
        expect(request(limit, newPeer)).toBe(200);
    });
});
