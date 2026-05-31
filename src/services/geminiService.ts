const API_ENDPOINT = '/api/chat';
const CONTEXT_WINDOW_SIZE = 20;

interface ChatMessage {
  role: "user" | "model";
  content: string;
}

interface GenerateResponseOptions {
  signal?: AbortSignal;
  freshContext?: boolean;
}

let requestCounter = 0;

export const generateAIResponse = async (
  prompt: string,
  history: ChatMessage[],
  options?: GenerateResponseOptions
): Promise<string> => {
  const { signal } = options || {};

  // Idempotency key — prevents duplicate sends for the same user action
  const id = ++requestCounter;
  const pendingKey = `scout-pending-${id}`;
  sessionStorage.setItem(pendingKey, '1');

  try {
    const timeoutMs = 25_000;
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = signal
      ? combineAbortSignals(signal, timeoutSignal)
      : timeoutSignal;

    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: prompt,
        history: history.slice(-CONTEXT_WINDOW_SIZE),
        freshContext: options?.freshContext,
      }),
      signal: combinedSignal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Request failed' }));
      const err = new Error(errorData.error || `Request failed with status ${response.status}`);
      (err as any).status = response.status;
      (err as any).retryAfter = errorData.retryAfter;
      throw err;
    }

    const data = await response.json();
    if (!data.response) throw new Error('No response from server');

    return data.response;
  } catch (error: unknown) {
    const err = error as Error & { name?: string };
    if (err.name === 'AbortError' || err.message === 'Cancelled.') {
      throw new Error('Cancelled.');
    }
    throw err;
  } finally {
    sessionStorage.removeItem(pendingKey);
  }
};

function combineAbortSignals(...signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const sig of signals) {
    if (sig.aborted) {
      controller.abort(sig.reason);
      return controller.signal;
    }
    sig.addEventListener('abort', () => controller.abort(sig.reason), { once: true });
  }
  return controller.signal;
}
