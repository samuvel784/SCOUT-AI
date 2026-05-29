import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  isError?: boolean;
  responseTime?: number; // in ms
}

interface ChatState {
  messages: Message[];
  theme: 'light' | 'dark';
  
  // Actions
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => string;
  updateMessage: (messageId: string, content: string, extra?: Partial<Omit<Message, 'id' | 'role'>>) => void;
  deleteMessage: (messageId: string) => void;
  clearMessages: () => void;
  
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      theme: 'dark',

      addMessage: (message) => {
        const id = crypto.randomUUID();
        set((state) => ({
          messages: [
            ...state.messages,
            {
              ...message,
              id,
              timestamp: Date.now(),
            },
          ],
        }));
        return id;
      },

      updateMessage: (messageId, content, extra = {}) => {
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId ? { ...m, content, ...extra } : m
          ),
        }));
      },

      deleteMessage: (messageId) => {
        set((state) => ({
          messages: state.messages.filter((m) => m.id !== messageId),
        }));
      },

      clearMessages: () => set({ messages: [] }),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
    }),
    {
      name: 'scout-chat-storage',
      partialize: (state) => ({
        messages: state.messages,
        theme: state.theme,
      }),
    }
  )
);

