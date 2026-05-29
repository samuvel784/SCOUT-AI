const API_ENDPOINT = '/api/chat';
const CONTEXT_WINDOW_SIZE = 10;

interface ChatMessage {
  role: "user" | "model";
  content: string;
}

interface GenerateResponseOptions {
  onChunk?: (chunk: string) => void;
  signal?: AbortSignal;
  freshContext?: boolean;
}

export const generateAIResponse = async (
  prompt: string,
  history: ChatMessage[],
  options?: GenerateResponseOptions
): Promise<string> => {
  const { signal } = options || {};

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: prompt,
        history: history.slice(-CONTEXT_WINDOW_SIZE),
        freshContext: options?.freshContext,
      }),
      signal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(errorData.error || `Request failed with status ${response.status}`);
    }

    const data = await response.json();
    if (!data.response) throw new Error('No response from server');

    if (options?.onChunk) {
      if (signal?.aborted) throw new Error('Cancelled.');
      options.onChunk(data.response);
    }

    return data.response;
  } catch (error: unknown) {
    const err = error as Error & { name?: string };
    if (err.name === 'AbortError' || err.message === 'Cancelled.') {
      throw new Error('Cancelled.');
    }
    throw new Error(err.message || 'Something went wrong. Try again.');
  }
};
