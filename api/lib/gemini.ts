import { ErrorCode, GeminiApiError } from './errors';
import { withRetry } from './retry';
import { logReq, logOk, logWarn } from './logger';

// ── Types ──

export interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

export interface GeminiContent {
  role: string;
  parts: GeminiPart[];
}

export interface GeminiImage {
  mimeType: string;
  data: string;
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

export interface GenerationConfig {
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
}

// ── Model chain configuration ──

interface ModelEntry {
  id: string;
  tier: string;
}

const DEFAULT_MODEL_CHAIN: ModelEntry[] = [
  { id: 'gemini-2.5-flash', tier: 'free' },
  { id: 'gemini-2.0-flash', tier: 'free' },
];

// ── Retry helpers ──

const RETRY_SECONDS_RE = /[Rr]etry\s+in\s+([\d.]+)\s*s(?:ec(?:ond)?s?)?/;

function extractRetrySeconds(message: string): number | undefined {
  const match = RETRY_SECONDS_RE.exec(message);
  if (match) {
    const seconds = parseFloat(match[1]);
    if (seconds > 0 && seconds < 300) return Math.ceil(seconds * 1000);
  }
  return undefined;
}

function isRetryable(err: Error): boolean {
  if (err instanceof GeminiApiError) {
    return (
      err.code === ErrorCode.RateLimited ||
      err.code === ErrorCode.ServiceUnavailable ||
      err.code === ErrorCode.Timeout ||
      err.code === ErrorCode.Network
    );
  }
  return true;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        resolve();
        return;
      }
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    }
  });
}

// ── Error classification ──

function classifyError(httpStatus: number, message: string, modelId: string): GeminiApiError {
  if (httpStatus === 429) {
    const isDailyQuota = /daily|per day/i.test(message);
    if (isDailyQuota) {
      return new GeminiApiError('Daily quota exhausted', ErrorCode.QuotaExhausted, 429, extractRetrySeconds(message), modelId);
    }
    const retryMs = extractRetrySeconds(message);
    return new GeminiApiError(`Rate limited: ${message}`, ErrorCode.RateLimited, 429, retryMs, modelId);
  }
  if (httpStatus === 401) return new GeminiApiError(message, ErrorCode.Auth, httpStatus, undefined, modelId);
  if (httpStatus === 403) return new GeminiApiError(message, ErrorCode.Forbidden, httpStatus, undefined, modelId);
  if (httpStatus === 404) return new GeminiApiError(message, ErrorCode.NotFound, httpStatus, undefined, modelId);
  if (httpStatus === 400) {
    // Gemini reports invalid/missing API keys as a 400.
    if (/api[\s_-]?key|API_KEY_INVALID|not valid/i.test(message)) {
      return new GeminiApiError(message, ErrorCode.Auth, httpStatus, undefined, modelId);
    }
    return new GeminiApiError(message, ErrorCode.BadRequest, httpStatus, undefined, modelId);
  }
  if (httpStatus === 502 || httpStatus === 503) {
    return new GeminiApiError(`Service unavailable (${httpStatus})`, ErrorCode.ServiceUnavailable, httpStatus, undefined, modelId);
  }
  return new GeminiApiError(message, ErrorCode.Internal, httpStatus, undefined, modelId);
}

// ── Single non-streaming call ──

async function callSingleModel(
  apiKey: string,
  modelId: string,
  systemPrompt: string,
  contents: GeminiContent[],
  config: GenerationConfig,
  signal?: AbortSignal,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`;

  const requestBody = {
    contents,
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: {
      temperature: config.temperature ?? 0.5,
      topP: config.topP ?? 0.9,
      topK: config.topK ?? 20,
      maxOutputTokens: config.maxOutputTokens ?? 2048,
    },
  };

  return withRetry(
    async (attempt) => {
      const timeoutMs = 15_000;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const combinedSignal = signal ? combineSignals(signal, controller.signal) : controller.signal;

      try {
        logReq(`gemini ${modelId} attempt ${attempt + 1}`);

        const response = await fetch(`${url}?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: combinedSignal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errorMessage = errorData?.error?.message || `HTTP ${response.status}`;
          logWarn(`gemini error ${modelId}`, { status: response.status, errorBody: errorData });
          throw classifyError(response.status, errorMessage, modelId);
        }

        const data: GeminiResponse = await response.json();

        if (data?.usageMetadata) {
          logOk(`gemini ${modelId}`, {
            promptTokens: data.usageMetadata.promptTokenCount,
            candidateTokens: data.usageMetadata.candidatesTokenCount,
            totalTokens: data.usageMetadata.totalTokenCount,
          });
        }

        const generatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const finishReason = data?.candidates?.[0]?.finishReason;

        if (!generatedText) {
          if (finishReason === 'SAFETY') {
            throw new GeminiApiError('Response blocked by safety filters', ErrorCode.Internal, undefined, undefined, modelId);
          }
          throw new GeminiApiError('No response generated', ErrorCode.NoResponse, undefined, undefined, modelId);
        }

        return generatedText;
      } catch (err) {
        clearTimeout(timeoutId);
        if (err instanceof GeminiApiError) throw err;
        if (err instanceof Error && err.name === 'AbortError') {
          throw new GeminiApiError('Request timed out', ErrorCode.Timeout, undefined, undefined, modelId);
        }
        throw new GeminiApiError(
          err instanceof Error ? err.message : String(err),
          ErrorCode.Network,
          undefined,
          undefined,
          modelId,
        );
      }
    },
    {
      maxAttempts: 2,
      baseDelayMs: 700,
      maxDelayMs: 1_500,
      signal,
      isRetryable,
      onRetry: (attempt, delayMs, err) => {
        logWarn(`retry ${modelId} attempt ${attempt} after ${delayMs}ms`, { error: err.message });
      },
    },
  );
}

// ── Single streaming call ──

async function callSingleModelStream(
  apiKey: string,
  modelId: string,
  systemPrompt: string,
  contents: GeminiContent[],
  config: GenerationConfig,
  signal: AbortSignal | undefined,
  onDelta: (text: string) => void,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:streamGenerateContent?alt=sse`;
  const requestBody = {
    contents,
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: {
      temperature: config.temperature ?? 0.5,
      topP: config.topP ?? 0.9,
      topK: config.topK ?? 20,
      maxOutputTokens: config.maxOutputTokens ?? 2048,
    },
  };

  const MAX_ATTEMPTS = 2;
  let emitted = false;
  let attempts = 0;

  while (attempts < MAX_ATTEMPTS) {
    if (signal?.aborted) throw new Error('Cancelled.');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    const combinedSignal = signal ? combineSignals(signal, controller.signal) : controller.signal;
    let full = '';

    try {
      logReq(`gemini stream ${modelId} attempt ${attempts + 1}`);

      const response = await fetch(`${url}&key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: combinedSignal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        logWarn(`gemini stream error ${modelId}`, { status: response.status, errorBody: errorData });
        throw classifyError(response.status, errorData?.error?.message || `HTTP ${response.status}`, modelId);
      }

      if (!response.body) {
        throw new GeminiApiError('No response body', ErrorCode.NoResponse, undefined, undefined, modelId);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newline: number;
        while ((newline = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newline).replace(/\r$/, '');
          buffer = buffer.slice(newline + 1);
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          let json: GeminiResponse;
          try {
            json = JSON.parse(payload) as GeminiResponse;
          } catch {
            continue;
          }

          if (json?.usageMetadata) {
            logOk(`gemini stream ${modelId}`, { tokens: json.usageMetadata.totalTokenCount });
          }

          const parts = json?.candidates?.[0]?.content?.parts;
          const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('') : '';
          if (text) {
            full += text;
            emitted = true;
            onDelta(text);
          }

          if (json?.candidates?.[0]?.finishReason === 'SAFETY') {
            const safetyError = new GeminiApiError('Response blocked by safety filters', ErrorCode.Internal, undefined, undefined, modelId);
            safetyError.partial = emitted;
            throw safetyError;
          }
        }
      }

      clearTimeout(timeoutId);

      if (!full.trim()) {
        throw new GeminiApiError('No response generated', ErrorCode.NoResponse, undefined, undefined, modelId);
      }

      return full;
    } catch (err) {
      clearTimeout(timeoutId);

      let error: GeminiApiError;
      if (err instanceof GeminiApiError) {
        error = err;
      } else if (err instanceof Error && err.name === 'AbortError') {
        error = new GeminiApiError('Request timed out', ErrorCode.Timeout, undefined, undefined, modelId);
      } else {
        error = new GeminiApiError(
          err instanceof Error ? err.message : String(err),
          ErrorCode.Network,
          undefined,
          undefined,
          modelId,
        );
      }

      error.partial = error.partial || emitted;

      if (emitted || !isRetryable(error) || attempts >= MAX_ATTEMPTS - 1 || signal?.aborted) {
        throw error;
      }

      attempts += 1;
      await delay(600 * attempts, signal);
    }
  }

  throw new GeminiApiError('Stream retry exhausted', ErrorCode.NoResponse);
}

// ── Fallback chains ──

export async function callGeminiWithFallback(
  apiKeys: string[],
  systemPrompt: string,
  contents: GeminiContent[],
  config?: GenerationConfig,
  signal?: AbortSignal,
  modelChain?: ModelEntry[],
): Promise<string> {
  const models = modelChain || DEFAULT_MODEL_CHAIN;
  let lastError: Error | null = null;

  for (let ki = 0; ki < apiKeys.length; ki++) {
    const key = apiKeys[ki];
    for (const model of models) {
      try {
        logReq(`trying key ${ki + 1}/${apiKeys.length}, model: ${model.id}`);
        const result = await callSingleModel(key, model.id, systemPrompt, contents, config || {}, signal);
        logOk(`key ${ki + 1} succeeded on ${model.id}`);
        return result;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (err instanceof GeminiApiError && (err.code === ErrorCode.QuotaExhausted || err.code === ErrorCode.Auth || err.code === ErrorCode.Forbidden)) {
          logWarn(`key ${ki + 1} unusable on ${model.id} (${err.code}), trying next key`);
          break;
        }
        // Otherwise fall through to the next model in the chain.
      }
    }
  }

  throw lastError || new GeminiApiError('All API keys exhausted', ErrorCode.QuotaExhausted);
}

export async function streamGeminiWithFallback(
  apiKeys: string[],
  systemPrompt: string,
  contents: GeminiContent[],
  config: GenerationConfig | undefined,
  signal: AbortSignal | undefined,
  onDelta: (text: string) => void,
  modelChain?: ModelEntry[],
): Promise<string> {
  const models = modelChain || DEFAULT_MODEL_CHAIN;
  let lastError: Error | null = null;

  for (let ki = 0; ki < apiKeys.length; ki++) {
    const key = apiKeys[ki];
    for (const model of models) {
      try {
        logReq(`trying key ${ki + 1}/${apiKeys.length}, model: ${model.id} (stream)`);
        const result = await callSingleModelStream(key, model.id, systemPrompt, contents, config || {}, signal, onDelta);
        logOk(`key ${ki + 1} succeeded on ${model.id} (stream)`);
        return result;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        const apiError = err instanceof GeminiApiError ? err : null;

        // Never fall back once bytes have already been streamed to the user.
        if (apiError?.partial || (err instanceof GeminiApiError && err.code === ErrorCode.RateLimited && err.retryAfterMs)) {
          throw err;
        }
        if (apiError && (apiError.code === ErrorCode.QuotaExhausted || apiError.code === ErrorCode.Auth || apiError.code === ErrorCode.Forbidden)) {
          logWarn(`key ${ki + 1} unusable on ${model.id} (${apiError.code}), trying next key`);
          break;
        }
        // Otherwise try the next model in the chain.
      }
    }
  }

  throw lastError || new GeminiApiError('All API keys exhausted', ErrorCode.QuotaExhausted);
}

// ── Contents builder ──

export function buildGeminiContents(
  history: Array<{ role: string; content: string }>,
  message: string,
  windowSize = 8,
  image?: GeminiImage,
): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const h of history.slice(-windowSize)) {
    const text = (h.content || '').trim();
    if (!text) continue;
    if (contents.length === 0 && h.role !== 'user') continue; // Gemini expects a user turn first
    if (contents.length > 0 && contents[contents.length - 1].role === h.role) continue; // enforce alternation
    contents.push({ role: h.role, parts: [{ text }] });
  }

  // Drop a trailing user turn so the new message doesn't duplicate it.
  while (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    contents.pop();
  }

  const parts: GeminiPart[] = [{ text: message }];
  if (image) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }
  contents.push({ role: 'user', parts });

  return contents;
}

// ── Helpers ──

function combineSignals(...signals: AbortSignal[]): AbortSignal {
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
