export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface ValidatedRequest {
  message: string;
  history: ChatMessage[];
  freshContext: boolean;
}

export interface ValidationError {
  status: number;
  error: string;
}

export function validateChatRequest(body: unknown): ValidatedRequest | ValidationError {
  if (!body || typeof body !== 'object') {
    return { status: 400, error: 'Invalid request body.' };
  }

  const { message, history, freshContext } = body as Record<string, unknown>;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return { status: 400, error: 'Message is required.' };
  }

  if (message.length > 10000) {
    return { status: 400, error: 'Message is too long. Keep it under 10,000 characters.' };
  }

  if (history !== undefined) {
    if (!Array.isArray(history)) {
      return { status: 400, error: 'Invalid history format.' };
    }
    for (const h of history) {
      if (!h || typeof h !== 'object' || (h.role !== 'user' && h.role !== 'model') || typeof h.content !== 'string') {
        return { status: 400, error: 'Invalid history format.' };
      }
    }
  }

  return {
    message: message.trim(),
    history: (history as ChatMessage[]) || [],
    freshContext: freshContext === true,
  };
}
