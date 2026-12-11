import {
  ErrorCode,
  GeminiApiError,
  containsSystemPrompt,
  errorHttpStatus,
  errorType,
  friendlyErrorMessage,
  sanitizeOutput,
} from './errors';
import { setCorsHeaders, setSecurityHeaders, isSameOrigin } from './cors';
import { checkRateLimit } from './rate-limit';
import { validateChatRequest } from './validate';
import { loadContextDocs, selectRelevantContext, clearContextCache } from './context';
import { buildSystemPrompt } from './persona';
import { buildGeminiContents, streamGeminiWithFallback } from './gemini';
import { logErr, logOk, logReq } from './logger';

// ─────────────────────────────────────────────────────────────────────────────
// Framework-agnostic request/response shapes (Vercel + Vite middleware)
// ─────────────────────────────────────────────────────────────────────────────

export interface ChatRequestLike {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

export interface ChatResponseLike {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  write(chunk: string): boolean;
  end(chunk?: string): unknown;
  on?(event: string, listener: () => void): unknown;
}

export interface ChatConfig {
  apiKeys: string[];
  vercelUrl?: string;
  /** Hard ceiling for a single streamed answer. */
  maxDurationMs?: number;
}

const MAX_BODY_CHARS = 8 * 1024 * 1024;

const SAFE_REPLACEMENT =
  "I'm here to answer questions about Sam and his projects. What would you like to know?";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function headerValue(req: ChatRequestLike, name: string): string | undefined {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

function clientIp(req: ChatRequestLike): string {
  const forwarded = headerValue(req, 'x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first || req.socket?.remoteAddress || 'unknown';
}

function sendJson(res: ChatResponseLike, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sendEvent(res: ChatResponseLike, event: string, data: unknown): void {
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client disconnected mid-stream; nothing more to do.
  }
}

function bodyString(body: unknown): string {
  if (typeof body === 'string') return body;
  try {
    return JSON.stringify(body ?? {});
  } catch {
    return '';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main handler
// ─────────────────────────────────────────────────────────────────────────────

export async function handleChat(
  req: ChatRequestLike,
  res: ChatResponseLike,
  config: ChatConfig,
): Promise<void> {
  const origin = headerValue(req, 'origin');
  const host = headerValue(req, 'x-forwarded-host') || headerValue(req, 'host');
  const corsAllowed = setCorsHeaders(origin, (k, v) => res.setHeader(k, v), config.vercelUrl);
  setSecurityHeaders((k, v) => res.setHeader(k, v));

  if (origin && !corsAllowed && !isSameOrigin(origin, host)) {
    logErr('cors', `Rejected origin: "${origin}"`);
    sendJson(res, 403, { success: false, error: 'Origin not allowed.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { success: false, error: 'Method not allowed.' });
    return;
  }

  const rawBody = bodyString(req.body);
  if (rawBody.length > MAX_BODY_CHARS) {
    sendJson(res, 413, { success: false, error: 'Request too large.' });
    return;
  }

  const rate = checkRateLimit(clientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    sendJson(res, 429, {
      success: false,
      type: 'RATE_LIMIT',
      error: `Too many questions at once. Try again in ${rate.retryAfterSeconds} seconds.`,
      retryAfter: rate.retryAfterSeconds,
    });
    return;
  }

  const validated = validateChatRequest(req.body);
  if ('status' in validated) {
    sendJson(res, validated.status, { success: false, error: validated.error });
    return;
  }

  if (config.apiKeys.length === 0) {
    logErr('config', 'No GEMINI_API_KEY set');
    sendJson(res, 500, { success: false, error: 'Server configuration error.' });
    return;
  }

  try {
    if (validated.freshContext) clearContextCache();

    // ── Build grounded context from the local `context/` folder ──
    const docs = loadContextDocs({ fresh: validated.freshContext });
    const { context, citations } = selectRelevantContext(docs, validated.message);
    const systemPrompt = buildSystemPrompt(context);
    const contents = buildGeminiContents(validated.history, validated.message, 8, validated.image);

    logReq('chat', {
      historyLen: validated.history.length,
      docs: docs.length,
      citations: citations.length,
      contextChars: context.length,
      hasImage: !!validated.image,
    });

    // ── Stream ──
    const controller = new AbortController();
    let closed = false;
    if (typeof res.on === 'function') {
      res.on('close', () => {
        closed = true;
        controller.abort();
      });
    }

    const maxDuration = config.maxDurationMs ?? 55_000;
    let timedOut = false;
    const safetyTimer = setTimeout(() => {
      if (closed) return;
      timedOut = true;
      controller.abort();
      sendEvent(res, 'error', {
        type: 'TIMEOUT',
        error: 'The response took too long. Please try again.',
      });
      try {
        res.end();
      } catch {
        // ignore
      }
    }, maxDuration);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.write(': connected\n\n');
    sendEvent(res, 'meta', { citations, docCount: docs.length });

    let accumulated = '';

    try {
      const started = Date.now();
      const full = await streamGeminiWithFallback(
        config.apiKeys,
        systemPrompt,
        contents,
        undefined,
        controller.signal,
        (text) => {
          accumulated += text;
          sendEvent(res, 'delta', { text });
        },
      );

      const cleaned = sanitizeOutput(full);

      if (containsSystemPrompt(full)) {
        logOk('output', { reason: 'prompt leak blocked' });
        sendEvent(res, 'replace', { text: SAFE_REPLACEMENT });
      } else if (!cleaned) {
        sendEvent(res, 'replace', { text: 'The AI returned an empty response. Please try again.' });
      }

      sendEvent(res, 'done', {
        citations,
        durationMs: Date.now() - started,
      });
    } catch (err) {
      if (closed || timedOut) return;

      const apiError = err instanceof GeminiApiError ? err : null;

      // If part of the answer already streamed, keep it rather than erroring.
      if (apiError?.partial && accumulated.trim()) {
        sendEvent(res, 'done', { citations, partial: true });
      } else {
        const retryAfter = apiError?.retryAfterMs ? Math.ceil(apiError.retryAfterMs / 1000) : undefined;
        logErr('stream', err);
        sendEvent(res, 'error', {
          type: errorType(err),
          error: friendlyErrorMessage(err),
          ...(retryAfter ? { retryAfter } : {}),
        });
      }
    } finally {
      clearTimeout(safetyTimer);
      if (!closed) {
        try {
          res.end();
        } catch {
          // ignore
        }
      }
    }
  } catch (err) {
    logErr('handler', err);
    if (!res.statusCode || res.statusCode === 200) {
      // No stream started yet.
      sendJson(res, errorHttpStatus(err), {
        success: false,
        type: errorType(err),
        error: friendlyErrorMessage(err),
        ...(err instanceof GeminiApiError && err.code === ErrorCode.QuotaExhausted ? { retryAfter: 60 } : {}),
      });
    }
  }
}
