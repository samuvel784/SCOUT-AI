export interface HistoryTurn {
  role: 'user' | 'model';
  content: string;
}

interface HistorySource {
  role: 'user' | 'model';
  content: string;
  isError?: boolean;
  isStreaming?: boolean;
}

/**
 * Turns UI messages into a clean Gemini history:
 * - drops empty / erroring / still-streaming messages
 * - drops leading model turns (e.g. the UI welcome message)
 * - enforces user/model alternation
 * - keeps only the most recent `windowSize` turns
 */
export function normalizeHistory(messages: HistorySource[], windowSize: number): HistoryTurn[] {
  const turns: HistoryTurn[] = [];

  for (const message of messages) {
    const content = (message.content || '').trim();
    if (!content || message.isError || message.isStreaming) continue;
    if (turns.length === 0 && message.role !== 'user') continue;
    if (turns.length > 0 && turns[turns.length - 1].role === message.role) continue;
    turns.push({ role: message.role, content });
  }

  // The newest user message is sent separately, so never leave it in history.
  while (turns.length > 0 && turns[turns.length - 1].role === 'user') turns.pop();

  return turns.slice(-windowSize);
}
