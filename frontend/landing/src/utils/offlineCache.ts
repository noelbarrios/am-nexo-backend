const CACHE_PREFIX = 'am_nexo_cache_v1:';

export interface CachedEntry<T> {
  data: T;
  savedAt: number;
}

export function writeOfflineCache<T>(key: string, data: T): void {
  try {
    const payload: CachedEntry<T> = {
      data,
      savedAt: Date.now(),
    };
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(payload));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function readOfflineCache<T>(key: string): CachedEntry<T> | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedEntry<T>;
  } catch {
    return null;
  }
}

export function clearOfflineCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
