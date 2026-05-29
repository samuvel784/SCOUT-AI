import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { fetchContextFileNames } from '../../api/lib/fetchContext';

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