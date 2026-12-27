import { context, trace } from '@opentelemetry/api';
import { NodeSDK } from '@opentelemetry/sdk-node';
import * as tracing from '@opentelemetry/sdk-trace';
import { AxiosError, AxiosHeaders } from 'axios';
import express from 'express';
import { once } from 'events';
import http from 'http';
import { Writable } from 'stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLogger, createRequestLogger, traceContextMixin } from './logger';

class LogSink extends Writable {
    public readonly entries: Record<string, unknown>[] = [];

    _write(chunk: Buffer, _encoding: BufferEncoding, callback: (error?: Error | null) => void) {
        this.entries.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
        callback();
    }
}

let telemetry: NodeSDK;

beforeAll(() => {
    telemetry = new NodeSDK({
        instrumentations: [],
        traceExporter: new tracing.InMemorySpanExporter(),
    });
    telemetry.start();
});

afterAll(async () => {
    await telemetry.shutdown();
});

describe('application error logging', () => {
    it.each([
        ['Bearer', 'fake-access-token'],
        ['Basic', Buffer.from('test-client:fake-client-secret').toString('base64')],
    ])('omits Axios request and response details with %s authorization', (scheme, credential) => {
        const sink = new LogSink();
        const logger = createLogger(sink);
        const config = {
            headers: new AxiosHeaders({ Authorization: `${scheme} ${credential}` }),
            data: 'grant_type=refresh_token&refresh_token=fake-refresh-token',
        };
        const request = { metadata: 'fake-request-secret' };
        const error = new AxiosError(
            'Request failed: fake-client-secret',
            AxiosError.ERR_BAD_REQUEST,
            config,
            request,
            {
                status: 400,
                statusText: 'Bad Request',
                headers: { 'set-cookie': ['session=fake-response-cookie'] },
                data: { access_token: 'fake-response-token' },
                config,
            }
        );

        logger.error({ err: error }, 'Spotify request failed');
        createRequestLogger(logger).logger.error({ err: error }, 'Request failed');

        const serialized = JSON.stringify(sink.entries);
        for (const secret of [
            credential,
            'fake-client-secret',
            'fake-refresh-token',
            'fake-request-secret',
            'fake-response-cookie',
            'fake-response-token',
        ]) {
            expect(serialized.includes(secret)).toBe(false);
        }
        expect(sink.entries[0]).toMatchObject({
            msg: 'Spotify request failed',
            err: { name: 'AxiosError', code: 'ERR_BAD_REQUEST', status: 400 },
        });
        expect(sink.entries[1]).toMatchObject({
            msg: 'Request failed',
            err: sink.entries[0]?.err,
        });
    });

    it('preserves diagnostics for ordinary errors without serializing extra properties', () => {
        const sink = new LogSink();
        const logger = createLogger(sink);
        const error = Object.assign(new TypeError('Unexpected value'), { code: 'TEST', details: 'private' });

        logger.error({ err: error }, 'Task failed');

        expect(sink.entries[0]?.err).toEqual({
            name: 'TypeError',
            message: 'Unexpected value',
            stack: error.stack,
            code: 'TEST',
        });
    });
});

describe('traceContextMixin', () => {
    it('does not add fields without an active span', () => {
        expect(traceContextMixin()).toEqual({});
    });

    it('adds the active span identifiers', () => {
        const span = trace.getTracer('logger-test').startSpan('active-span');

        const fields = context.with(trace.setSpan(context.active(), span), traceContextMixin);

        expect(fields).toEqual({
            trace_id: span.spanContext().traceId,
            span_id: span.spanContext().spanId,
            trace_flags: '01',
        });

        span.end();
    });

    it('adds identifiers to handler and completed request logs', async () => {
        const sink = new LogSink();
        const testLogger = createLogger(sink);
        const middleware = createRequestLogger(testLogger);
        const app = express();

        app.use((req, res) => {
            const span = trace.getTracer('logger-test').startSpan('request-span');
            context.with(trace.setSpan(context.active(), span), () => {
                middleware(req, res, () => {
                    testLogger.info('Handler log');
                    res.status(204).end();
                    span.end();
                });
            });
        });

        const server = app.listen(0);
        await once(server, 'listening');
        const address = server.address();
        if (!address || typeof address === 'string') {
            throw new Error('Expected server to listen on a TCP port');
        }

        await new Promise<void>((resolve, reject) => {
            const request = http.get(`http://127.0.0.1:${address.port}/`, (response) => {
                response.resume();
                response.on('end', resolve);
            });
            request.on('error', reject);
        });
        await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });

        const handlerLog = sink.entries.find((entry) => entry.msg === 'Handler log');
        const completionLog = sink.entries.find((entry) => entry.msg === 'request completed');

        expect(handlerLog).toMatchObject({
            trace_id: expect.any(String),
            span_id: expect.any(String),
            trace_flags: '01',
        });
        expect(completionLog).toMatchObject({
            trace_id: handlerLog?.trace_id,
            span_id: handlerLog?.span_id,
            trace_flags: handlerLog?.trace_flags,
        });
    });
});
