interface GeminiContent {
  role: string;
  parts: { text: string }[];
}

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
}

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
const MAX_RETRIES = 2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const RETRY_DELAY_RE = /[Rr]etry\s+in\s+([\d.]+)\s*s(?:ec(?:ond)?s?)?/;

export async function callGeminiAPI(
  apiKey: string,
  systemPrompt: string,
  contents: GeminiContent[],
  config?: { temperature?: number; topP?: number; topK?: number; maxOutputTokens?: number }
): Promise<string> {
  const requestBody = {
    contents,
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    generationConfig: {
      temperature: config?.temperature ?? 0.5,
      topP: config?.topP ?? 0.9,
      topK: config?.topK ?? 20,
      maxOutputTokens: config?.maxOutputTokens ?? 2048,
    },
  };

  const TIMEOUT_MS = 8_000;

  let attempt = 0;
  let lastError: Error | null = null;

  while (attempt < MAX_RETRIES) {
    try {
      const timeoutController = new AbortController();
      const timeoutId = setTimeout(() => timeoutController.abort(), TIMEOUT_MS);

      const response = await fetch(`${API_URL}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: timeoutController.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData?.error?.message || `HTTP ${response.status}`;

        if (response.status === 429 || response.status === 503 || response.status === 502) {
          attempt++;
          if (attempt < MAX_RETRIES) {
            const delay = extractRetryDelay(errorMessage, attempt);
            await sleep(delay);
            continue;
          }
        }

        throw new Error(errorMessage);
      }

      const data: GeminiResponse = await response.json();
      const generatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!generatedText) {
        throw new Error('No response generated');
      }

      return generatedText;
    } catch (error: unknown) {
      const err = error as Error & { name?: string };
      if (err.name === 'AbortError') throw new Error('Request timed out. Try again.');
      const isNonRetryable = err.message?.includes('400') || err.message?.includes('401') || err.message?.includes('403') || err.message?.includes('404') || err.message?.includes('RESOURCE_EXHAUSTED');
      if (isNonRetryable) throw err;
      lastError = err;
      attempt++;
      if (attempt >= MAX_RETRIES) break;
      const delay = extractRetryDelay(err.message || '', attempt);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Service busy. Try again.');
}

function extractRetryDelay(message: string, attempt: number): number {
  const match = RETRY_DELAY_RE.exec(message);
  if (match) {
    const seconds = parseFloat(match[1]);
    if (seconds > 0 && seconds < 120) return Math.ceil(seconds * 1000);
  }
  return Math.min(Math.pow(2, attempt) * 1000, 16_000);
}

export function friendlyError(message: string): string {
  if (!message) return 'Something went wrong. Try again.';

  if (message.includes('quota') || message.includes('rate_limit') || message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return "Rate limited by API. The AI is retrying automatically — please wait.";
  }
  if (message.includes('503') || message.includes('502')) return 'Service is temporarily down. Try again in a few seconds.';
  if (message.includes('401') || message.includes('403')) return 'Authentication issue. Check the API key configuration.';
  if (message.includes('400')) return "Couldn't process that. Try rephrasing.";
  if (message.includes('404')) return 'Model not found. Check the configuration.';
  if (message.includes('API') || message.includes('key') || message.includes('auth')) return 'API key issue. Check the configuration.';
  if (message.includes('network') || message.includes('fetch') || message.includes('connection')) return 'Connection error. Check your internet.';

  return 'Something went wrong. Try again.';
}

export function sanitizeOutput(text: string): string {
  return text
    .replace(/\0/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}
