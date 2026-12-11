import { setCorsHeaders, setSecurityHeaders, isSameOrigin } from './cors';
import { getContextFileList } from './context';
import type { ChatRequestLike, ChatResponseLike } from './chat-core';

export interface KnowledgeConfig {
  vercelUrl?: string;
}

function headerValue(req: ChatRequestLike, name: string): string | undefined {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return Array.isArray(raw) ? raw[0] : raw;
}

function sendJson(res: ChatResponseLike, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export async function handleKnowledge(
  req: ChatRequestLike,
  res: ChatResponseLike,
  config: KnowledgeConfig,
): Promise<void> {
  const origin = headerValue(req, 'origin');
  const host = headerValue(req, 'x-forwarded-host') || headerValue(req, 'host');
  const corsAllowed = setCorsHeaders(origin, (k, v) => res.setHeader(k, v), config.vercelUrl);
  setSecurityHeaders((k, v) => res.setHeader(k, v));

  if (origin && !corsAllowed && !isSameOrigin(origin, host)) {
    sendJson(res, 403, { ok: false, error: 'Origin not allowed.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }

  const url = req.url || '';
  const fresh = /(?:^|[?&])fresh=1(?:&|$)/.test(url);

  try {
    const files = getContextFileList(fresh);
    sendJson(res, 200, {
      ok: true,
      count: files.length,
      files,
      source: 'context/',
      fresh,
    });
  } catch {
    sendJson(res, 500, { ok: false, count: 0, files: [], error: 'Could not read knowledge notes.' });
  }
}
