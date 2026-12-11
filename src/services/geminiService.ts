import type { HistoryTurn } from '../lib/history';

const API_ENDPOINT = '/api/chat';
const CLIENT_TIMEOUT_MS = 65_000;

export interface StreamResult {
  full: string;
  citations: string[];
  replaced: boolean;
}

export interface StreamOptions {
  signal?: AbortSignal;
  freshContext?: boolean;
  /** Optional image as a data URL. */
  image?: string;
  onMeta?: (meta: { citations: string[]; docCount: number }) => void;
  onDelta?: (text: string) => void;
  onReplace?: (text: string) => void;
}

interface ApiErrorData {
  error?: string;
  retryAfter?: number;
  type?: string;
}

function parseImage(dataUrl?: string): { mimeType: string; data: string } | undefined {
  if (!dataUrl) return undefined;
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) return undefined;
  return { mimeType: match[1], data: match[2] };
}

function makeError(message: string, status?: number, retryAfter?: number): Error {
  const err = new Error(message) as Error & { status?: number; retryAfter?: number };
  if (status) err.status = status;
  if (retryAfter) err.retryAfter = retryAfter;
  return err;
}

/**
 * Sends a question and consumes the server's Server-Sent Events stream,
 * calling `onDelta` for each token chunk. Falls back to a JSON response if the
 * server (or a proxy) doesn't stream.
 */
export async function streamAIResponse(
  prompt: string,
  history: HistoryTurn[],
  options: StreamOptions = {},
): Promise<StreamResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  const signal = options.signal
    ? combineAbortSignals(options.signal, controller.signal)
    : controller.signal;

  try {
    const image = parseImage(options.image);
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
        message: prompt,
        history,
        freshContext: options.freshContext,
        ...(image ? { image } : {}),
      }),
      signal,
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as ApiErrorData;
      throw makeError(data.error || `Request failed (${response.status})`, response.status, data.retryAfter);
    }

    const contentType = response.headers.get('content-type') || '';

    // Fallback: plain JSON response.
    if (!contentType.includes('text/event-stream') || !response.body) {
      const data = (await response.json()) as { response?: string; full?: string; citations?: string[]; error?: string };
      if (data.error) throw makeError(data.error);
      const full = data.response || data.full || '';
      if (!full) throw makeError('No response from server');
      options.onDelta?.(full);
      return { full, citations: data.citations || [], replaced: false };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    let replaced = false;
    let citations: string[] = [];
    let streamError: Error | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        listenToBlock(block, {
          onMeta: (meta) => {
            citations = meta.citations;
            options.onMeta?.(meta);
          },
          onDelta: (text) => {
            full += text;
            options.onDelta?.(text);
          },
          onReplace: (text) => {
            replaced = true;
            full = text;
            options.onReplace?.(text);
          },
          onDone: (done) => {
            if (done.citations) citations = done.citations;
          },
          onError: (err) => {
            streamError = err;
          },
        });
      }
    }

    if (streamError) throw streamError;
    if (!full.trim()) throw makeError('The AI returned an empty response. Please try again.');
    return { full, citations, replaced };
  } catch (err) {
    const typed = err as Error & { name?: string };
    if (typed.name === 'AbortError' || options.signal?.aborted) {
      throw makeError('Cancelled.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

function listenToBlock(
  block: string,
  handlers: {
    onMeta: (meta: { citations: string[]; docCount: number }) => void;
    onDelta: (text: string) => void;
    onReplace: (text: string) => void;
    onDone: (done: { citations?: string[]; partial?: boolean }) => void;
    onError: (err: Error) => void;
  },
) {
  let event = 'message';
  const dataLines: string[] = [];

  for (const rawLine of block.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }

  if (dataLines.length === 0) return;

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
  } catch {
    return;
  }

  switch (event) {
    case 'meta':
      handlers.onMeta({
        citations: Array.isArray(payload.citations) ? (payload.citations as string[]) : [],
        docCount: typeof payload.docCount === 'number' ? payload.docCount : 0,
      });
      break;
    case 'delta':
      if (typeof payload.text === 'string') handlers.onDelta(payload.text);
      break;
    case 'replace':
      if (typeof payload.text === 'string') handlers.onReplace(payload.text);
      break;
    case 'done':
      handlers.onDone({
        citations: Array.isArray(payload.citations) ? (payload.citations as string[]) : undefined,
        partial: payload.partial === true,
      });
      break;
    case 'error':
      handlers.onError(
        makeError(
          typeof payload.error === 'string' ? payload.error : 'Something went wrong.',
          typeof payload.retryAfter === 'number' ? 429 : undefined,
          typeof payload.retryAfter === 'number' ? payload.retryAfter : undefined,
        ),
      );
      break;
    default:
      break;
  }
}

function combineAbortSignals(...signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      return controller.signal;
    }
    signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}
