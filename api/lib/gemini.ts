import { ErrorCode, GeminiApiError, shouldFallback } from './errors';
import { withRetry } from './retry';
import { logReq, logOk, logWarn } from './logger';

// ── Types ──

interface GeminiContent {
  role: string;
  parts: { text: string }[];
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

interface GenerationConfig {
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
  { id: 'gemini-2.0-flash', tier: 'free' },
  { id: 'gemini-1.5-flash-8b', tier: 'free' },
];

// ── Core Gemini API call (single model, with retry) ──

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
      const timeoutMs = 8_000;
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
          const errorStatus = errorData?.error?.status || '';

          throw classifyError(response.status, errorStatus, errorMessage, modelId);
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
      maxAttempts: 3,
      baseDelayMs: 1000,
      maxDelayMs: 8_000,
      signal,
      onRetry: (attempt, delay, err) => {
        logWarn(`retry ${modelId} attempt ${attempt} after ${delay}ms`, { error: err.message });
      },
    },
  );
}

// ── Classify HTTP errors ──

function classifyError(
  httpStatus: number,
  errorStatus: string,
  message: string,
  modelId: string,
): GeminiApiError {
  if (httpStatus === 429) {
    if (errorStatus === 'RESOURCE_EXHAUSTED') {
      const retryMs = extractRetrySeconds(message);
      return new GeminiApiError('Daily quota exhausted', ErrorCode.QuotaExhausted, 429, retryMs, modelId);
    }
    const retryMs = extractRetrySeconds(message);
    if (retryMs) {
      return new GeminiApiError(`Rate limited: ${message}`, ErrorCode.RateLimited, 429, retryMs, modelId);
    }
    return new GeminiApiError(`Rate limited: ${message}`, ErrorCode.RateLimited, 429, undefined, modelId);
  }

  if (httpStatus === 401 || httpStatus === 403) {
    return new GeminiApiError(message, httpStatus === 401 ? ErrorCode.Auth : ErrorCode.Forbidden, httpStatus, undefined, modelId);
  }

  if (httpStatus === 404) {
    return new GeminiApiError(message, ErrorCode.NotFound, httpStatus, undefined, modelId);
  }

  if (httpStatus === 400) {
    return new GeminiApiError(message, ErrorCode.BadRequest, httpStatus, undefined, modelId);
  }

  if (httpStatus === 502 || httpStatus === 503) {
    return new GeminiApiError(`Service unavailable (${httpStatus})`, ErrorCode.ServiceUnavailable, httpStatus, undefined, modelId);
  }

  return new GeminiApiError(message, ErrorCode.Internal, httpStatus, undefined, modelId);
}

// ── Fallback chain ──

export async function callGeminiWithFallback(
  apiKey: string,
  systemPrompt: string,
  contents: GeminiContent[],
  config?: GenerationConfig,
  signal?: AbortSignal,
  modelChain?: ModelEntry[],
): Promise<string> {
  const models = modelChain || DEFAULT_MODEL_CHAIN;
  const lastIndex = models.length - 1;
  let quotaErrors: string[] = [];

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      logReq(`trying model: ${model.id}`);
      const result = await callSingleModel(apiKey, model.id, systemPrompt, contents, config || {}, signal);
      logOk(`model ${model.id} succeeded`);
      return result;
    } catch (err) {
      if (err instanceof GeminiApiError) {
        if (!shouldFallback(err.code) || i === lastIndex) {
          if (err.code === ErrorCode.QuotaExhausted) {
            quotaErrors.push(`${model.id}: quota exhausted`);
            logWarn(`model ${model.id} quota exhausted, trying next`);
            continue;
          }
          throw err;
        }
        logWarn(`model ${model.id} failed (${err.code}), trying next`);
      } else {
        if (i === lastIndex) throw err;
        logWarn(`model ${model.id} failed unexpectedly, trying next`);
      }
    }
  }

  const detail = quotaErrors.length > 0
    ? `All models exhausted: ${quotaErrors.join('; ')}`
    : 'All models failed';

  throw new GeminiApiError(detail, ErrorCode.QuotaExhausted);
}

export function buildGeminiContents(
  history: Array<{ role: string; content: string }>,
  message: string,
  windowSize = 20,
): GeminiContent[] {
  const contents = history.slice(-windowSize).map(h => ({
    role: h.role,
    parts: [{ text: h.content }],
  }));
  contents.push({ role: 'user', parts: [{ text: message }] });
  return contents;
}

// ── Helpers ──

const RETRY_SECONDS_RE = /[Rr]etry\s+in\s+([\d.]+)\s*s(?:ec(?:ond)?s?)?/;

function extractRetrySeconds(message: string): number | undefined {
  const match = RETRY_SECONDS_RE.exec(message);
  if (match) {
    const seconds = parseFloat(match[1]);
    if (seconds > 0 && seconds < 300) return Math.ceil(seconds * 1000);
  }
  return undefined;
}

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
