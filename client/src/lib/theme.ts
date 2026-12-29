export type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

function getMetaElement(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

function getSystemScheme(): ResolvedScheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getStoredScheme(): ResolvedScheme | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

export function getResolvedScheme(): ResolvedScheme {
  return getStoredScheme() ?? getSystemScheme();
}

export function applyMetaScheme(stored: ResolvedScheme | null): void {
  const meta = getMetaElement();
  if (meta) {
    meta.content = stored ?? 'light dark';
  }
}

/**
 * Two-state dark mode toggle (per Modern Web Guidance):
 * - Target = opposite of currently rendered scheme
 * - If target matches system preference, remove stored value so UI follows system again
 * - Otherwise store target literally
 */
export function toggleColorScheme(): ResolvedScheme {
  const current = getResolvedScheme();
  const target: ResolvedScheme = current === 'dark' ? 'light' : 'dark';
  const system = getSystemScheme();
  const nextStored: ResolvedScheme | null = target === system ? null : target;

  try {
    if (nextStored === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, nextStored);
    }
  } catch {
    // Still apply visually even if localStorage is unavailable
  }

  applyMetaScheme(nextStored);
  return target;
}

export function subscribeSchemeChanges(
  onChange: (scheme: ResolvedScheme) => void
): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  const handleMedia = () => {
    onChange(getResolvedScheme());
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      const stored = getStoredScheme();
      applyMetaScheme(stored);
      onChange(getResolvedScheme());
    }
  };

  media.addEventListener('change', handleMedia);
  window.addEventListener('storage', handleStorage);

  return () => {
    media.removeEventListener('change', handleMedia);
    window.removeEventListener('storage', handleStorage);
  };
}
