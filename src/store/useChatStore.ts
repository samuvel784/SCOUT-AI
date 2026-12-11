import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';
export type Feedback = 'up' | 'down';

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  isError?: boolean;
  isStreaming?: boolean;
  responseTime?: number; // in ms
  citations?: string[];
  image?: string; // data URL
  feedback?: Feedback;
}

interface ChatState {
  messages: Message[];
  theme: Theme;

  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => string;
  patchMessage: (messageId: string, patch: Partial<Omit<Message, 'id' | 'role'>>) => void;
  appendToMessage: (messageId: string, chunk: string) => void;
  deleteMessage: (messageId: string) => void;
  truncateFromIndex: (index: number) => void;
  setFeedback: (messageId: string, feedback: Feedback) => void;
  clearMessages: () => void;

  setTheme: (theme: Theme) => void;
  cycleTheme: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      theme: 'dark',

      addMessage: (message) => {
        const id = crypto.randomUUID();
        set((state) => ({
          messages: [...state.messages, { ...message, id, timestamp: Date.now() }],
        }));
        return id;
      },

      patchMessage: (messageId, patch) => {
        set((state) => ({
          messages: state.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
        }));
      },

      appendToMessage: (messageId, chunk) => {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId ? { ...m, content: m.content + chunk } : m,
          ),
        }));
      },

      deleteMessage: (messageId) => {
        set((state) => ({ messages: state.messages.filter((m) => m.id !== messageId) }));
      },

      truncateFromIndex: (index) => {
        set((state) => ({ messages: state.messages.slice(0, Math.max(0, index)) }));
      },

      setFeedback: (messageId, feedback) => {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId
              ? { ...m, feedback: m.feedback === feedback ? undefined : feedback }
              : m,
          ),
        }));
      },

      clearMessages: () => set({ messages: [] }),

      setTheme: (theme) => set({ theme }),
      cycleTheme: () =>
        set((state) => ({
          theme: state.theme === 'light' ? 'dark' : state.theme === 'dark' ? 'system' : 'light',
        })),
    }),
    {
      name: 'scout-chat-storage',
      version: 2,
      // Only the theme survives a reload — conversations always start fresh.
      partialize: (state) => ({ theme: state.theme }),
      migrate: (persisted) => {
        const previous = persisted as Partial<ChatState> | undefined;
        return { theme: previous?.theme ?? 'dark' } as ChatState;
      },
    },
  ),
);
