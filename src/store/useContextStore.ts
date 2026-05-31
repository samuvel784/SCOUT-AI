import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const GITHUB_API = 'https://api.github.com/repos/samuvel784/AI-Contexts/contents';

async function fetchContextFileNames(): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    const resp = await fetch(GITHUB_API, {
      headers: { Accept: 'application/vnd.github.v3+json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) return [];
    const files: Array<{ name: string; type: string }> = await resp.json();
    return files.filter(f => f.type === 'file' && f.name.endsWith('.md')).map(f => f.name);
  } catch {
    return [];
  }
}

interface ContextState {
  fileNames: string[];
  isLoading: boolean;
  error: string | null;
  knowledgeDeleted: boolean;
  loadFileNames: () => Promise<void>;
  clearFileNames: () => void;
}

export const useContextStore = create<ContextState>()(
  persist(
    (set) => ({
      fileNames: [],
      isLoading: false,
      error: null,
      knowledgeDeleted: false,

      loadFileNames: async () => {
        set({ isLoading: true, error: null });
        try {
          const names = await fetchContextFileNames();
          set({ fileNames: names, isLoading: false, knowledgeDeleted: false });
        } catch (err) {
          console.error('[context] Failed to load context file names:', err);
          set({ error: 'Failed to load context', isLoading: false });
        }
      },

      clearFileNames: () => set({ fileNames: [], error: null, knowledgeDeleted: true }),
    }),
    {
      name: 'scout-context-storage',
      partialize: (state) => ({
        fileNames: state.fileNames,
        knowledgeDeleted: state.knowledgeDeleted,
      }),
    }
  )
);