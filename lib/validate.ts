export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface ChatImage {
  mimeType: string;
  /** Base64 payload without the data URL prefix. */
  data: string;
}

export interface ValidatedRequest {
  message: string;
  history: ChatMessage[];
  freshContext: boolean;
  image?: ChatImage;
}

export interface ValidationError {
  status: number;
  error: string;
}

const MAX_MESSAGE_CHARS = 10_000;
const MAX_HISTORY_ITEMS = 40;
const MAX_HISTORY_CONTENT = 20_000;
const MAX_IMAGE_BASE64 = 6 * 1024 * 1024; // ~4.5MB binary
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

function normalizeImage(raw: unknown): ChatImage | ValidationError | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object') return { status: 400, error: 'Invalid image attachment.' };

  const { mimeType, data } = raw as Record<string, unknown>;
  if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    return { status: 400, error: 'Unsupported image type. Use PNG, JPEG, WebP, or GIF.' };
  }
  if (typeof data !== 'string' || data.length === 0) {
    return { status: 400, error: 'Invalid image attachment.' };
  }

  // Accept either a raw base64 string or a data URL.
  const base64 = data.includes(',') ? data.slice(data.indexOf(',') + 1) : data;
  if (base64.length > MAX_IMAGE_BASE64) {
    return { status: 413, error: 'Image is too large. Keep it under 4MB.' };
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64)) {
    return { status: 400, error: 'Invalid image encoding.' };
  }

  return { mimeType, data: base64.replace(/\s/g, '') };
}

export function validateChatRequest(body: unknown): ValidatedRequest | ValidationError {
  if (!body || typeof body !== 'object') {
    return { status: 400, error: 'Invalid request body.' };
  }

  const { message, history, freshContext, image } = body as Record<string, unknown>;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return { status: 400, error: 'Message is required.' };
  }

  if (message.length > MAX_MESSAGE_CHARS) {
    return { status: 400, error: `Message is too long. Keep it under ${MAX_MESSAGE_CHARS.toLocaleString()} characters.` };
  }

  if (history !== undefined) {
    if (!Array.isArray(history)) {
      return { status: 400, error: 'Invalid history format.' };
    }
    if (history.length > MAX_HISTORY_ITEMS) {
      return { status: 400, error: 'Conversation history is too long.' };
    }
    for (const h of history) {
      if (!h || typeof h !== 'object' || (h.role !== 'user' && h.role !== 'model') || typeof h.content !== 'string') {
        return { status: 400, error: 'Invalid history format.' };
      }
      if ((h.content as string).length > MAX_HISTORY_CONTENT) {
        return { status: 400, error: 'Conversation history is too long.' };
      }
    }
  }

  const normalizedImage = normalizeImage(image);
  if (normalizedImage && 'status' in normalizedImage) return normalizedImage;

  return {
    message: message.trim(),
    history: (history as ChatMessage[]) || [],
    freshContext: freshContext === true,
    ...(normalizedImage ? { image: normalizedImage } : {}),
  };
}
