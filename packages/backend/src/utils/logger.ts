import { isSpanContextValid, trace } from '@opentelemetry/api';
import { isAxiosError } from 'axios';
import pino from 'pino';
import { pinoHttp } from 'pino-http';

export function traceContextMixin() {
    const span = trace.getActiveSpan();
    if (!span) {
        return {};
    }

    const spanContext = span.spanContext();
    if (!isSpanContextValid(spanContext)) {
        return {};
    }

    return {
        trace_id: spanContext.traceId,
        span_id: spanContext.spanId,
        trace_flags: spanContext.traceFlags.toString(16).padStart(2, '0'),
    };
}

const safeAxiosCodes = new Set([
    'ERR_BAD_REQUEST',
    'ERR_BAD_RESPONSE',
    'ERR_CANCELED',
    'ERR_NETWORK',
    'ECONNABORTED',
    'ECONNREFUSED',
    'ECONNRESET',
    'ENOTFOUND',
    'ETIMEDOUT',
]);

function serializeError(error: unknown) {
    if (isAxiosError(error)) {
        const status = error.response?.status;
        return {
            name: 'AxiosError',
            // Adapter messages and stacks can include request URLs or other credentials.
            message: 'HTTP client request failed',
            code: error.code && safeAxiosCodes.has(error.code) ? error.code : undefined,
            status: typeof status === 'number' ? status : undefined,
        };
    }

    if (error instanceof Error) {
        const code = (error as NodeJS.ErrnoException).code;
        return {
            name: error.name,
            message: error.message,
            stack: error.stack,
            code: typeof code === 'string' ? code : undefined,
        };
    }

    return error == null ? undefined : { name: 'NonError' };
}

export function createLogger(destination?: pino.DestinationStream) {
    return pino(
        {
            level: process.env.LOG_LEVEL || 'info',
            transport:
                !destination && process.env.NODE_ENV !== 'production'
                    ? {
                          target: 'pino-pretty',
                          options: {
                              colorize: true,
                              translateTime: 'SYS:standard',
                          },
                      }
                    : undefined,
            base: {
                service: 'spotify-reblend-backend',
                env: process.env.NODE_ENV,
            },
            serializers: { err: serializeError },
            mixin: traceContextMixin,
        },
        destination
    );
}

export const logger = createLogger();

export function createRequestLogger(appLogger: pino.Logger) {
    return pinoHttp({
        logger: appLogger,
        // Keep the original error for the allowlist rather than using pino-http's default serializer.
        wrapSerializers: false,
        customLogLevel: (_req, res, err) => {
            if (res.statusCode >= 500 || err) {
                return 'error';
            }
            if (res.statusCode >= 400) {
                return 'warn';
            }
            return 'info';
        },
        serializers: {
            err: serializeError,
            req: pino.stdSerializers.wrapRequestSerializer((req) => ({
                id: req.id,
                method: req.method,
                url: req.url,
                query: req.query,
                params: req.params,
                headers: {
                    'user-agent': req.headers['user-agent'],
                    'content-type': req.headers['content-type'],
                    origin: req.headers.origin,
                    referer: req.headers.referer,
                    'x-forwarded-for': req.headers['x-forwarded-for'],
                },
            })),
            res: pino.stdSerializers.wrapResponseSerializer((res) => ({
                statusCode: res.statusCode,
            })),
        },
    });
}

export const requestLogger = createRequestLogger(logger);
