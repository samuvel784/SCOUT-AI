import { useEffect, useState } from 'react';
import { useChatStore } from '../store/useChatStore';

function prefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Resolves the store theme (light/dark/system) to a concrete dark/light flag. */
export function useResolvedTheme(): boolean {
  const theme = useChatStore((state) => state.theme);
  const [isDark, setIsDark] = useState(
    () => theme === 'dark' || (theme === 'system' && prefersDark()),
  );

  useEffect(() => {
    const update = () => setIsDark(theme === 'dark' || (theme === 'system' && prefersDark()));
    update();
    if (theme !== 'system') return;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [theme]);

  return isDark;
}
