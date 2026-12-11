import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface KnowledgeFile {
  name: string;
  size: number;
}

async function fetchKnowledge(fresh: boolean): Promise<KnowledgeFile[]> {
  const response = await fetch(`/api/knowledge${fresh ? '?fresh=1' : ''}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Knowledge request failed (${response.status})`);
  const data = (await response.json()) as { ok?: boolean; files?: KnowledgeFile[] };
  if (!data.ok) throw new Error('Knowledge unavailable');
  return Array.isArray(data.files) ? data.files : [];
}

interface ContextState {
  files: KnowledgeFile[];
  isLoading: boolean;
  error: string | null;
  lastLoaded: number | null;
  /** Set after a manual reload so the next chat request bypasses cache. */
  freshRequested: boolean;

  loadKnowledge: (fresh?: boolean) => Promise<void>;
  consumeFresh: () => boolean;
}

export const useContextStore = create<ContextState>()(
  persist(
    (set, get) => ({
      files: [],
      isLoading: false,
      error: null,
      lastLoaded: null,
      freshRequested: false,

      loadKnowledge: async (fresh = false) => {
        set({ isLoading: true, error: null });
        try {
          const files = await fetchKnowledge(fresh);
          set({
            files,
            isLoading: false,
            lastLoaded: Date.now(),
            ...(fresh ? { freshRequested: true } : {}),
          });
        } catch (err) {
          console.error('[knowledge] Failed to load notes:', err);
          set({ error: 'Could not load notes', isLoading: false });
        }
      },

      consumeFresh: () => {
        const fresh = get().freshRequested;
        if (fresh) set({ freshRequested: false });
        return fresh;
      },
    }),
    {
      name: 'scout-context-storage',
      partialize: (state) => ({ files: state.files, lastLoaded: state.lastLoaded }),
    },
  ),
);
