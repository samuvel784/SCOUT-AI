export interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  signal?: AbortSignal;
  onRetry?: (attempt: number, delayMs: number, error: Error) => void;
  isRetryable?: (error: Error) => boolean;
}

const RETRY_DELAY_RE = /[Rr]etry\s+in\s+([\d.]+)\s*s(?:ec(?:ond)?s?)?/;

export function extractRetryDelay(message: string, fallbackMs: number): number {
  const match = RETRY_DELAY_RE.exec(message);
  if (match) {
    const seconds = parseFloat(match[1]);
    if (seconds > 0 && seconds < 300) return Math.ceil(seconds * 1000);
  }
  return fallbackMs;
}

function jitter(delay: number): number {
  return Math.round(delay * (0.8 + Math.random() * 0.4));
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const { maxAttempts, baseDelayMs, maxDelayMs, signal, onRetry, isRetryable } = options;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (signal?.aborted) {
      throw new Error('Cancelled.');
    }
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt >= maxAttempts - 1) break;
      if (isRetryable && !isRetryable(lastError)) break;

      const delay = Math.min(
        extractRetryDelay(lastError.message, jitter(Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs))),
        maxDelayMs,
      );
      onRetry?.(attempt + 1, delay, lastError);
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, delay);
        if (signal) {
          signal.addEventListener('abort', () => {
            clearTimeout(timer);
            resolve();
          }, { once: true });
        }
      });
    }
  }

  throw lastError || new Error('Retry exhausted');
}
