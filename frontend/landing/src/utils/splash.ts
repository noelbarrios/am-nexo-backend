export const VISITED_STORAGE_KEY = 'am_nexo_visited';
export const FIRST_VISIT_SPLASH_MS = 1500;
export const RETURNING_VISIT_SPLASH_MS = 500;

export function getSplashDurationMs(search: string, hasVisited: boolean): number {
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') {
    return 0;
  }
  return hasVisited ? RETURNING_VISIT_SPLASH_MS : FIRST_VISIT_SPLASH_MS;
}

export function readHasVisitedApp(): boolean {
  try {
    return window.localStorage.getItem(VISITED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markAppVisited(): void {
  try {
    window.localStorage.setItem(VISITED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}
