const RAW_API_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL) ||
  '';

const CLEAN_API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path) return CLEAN_API_BASE || '/';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return CLEAN_API_BASE ? `${CLEAN_API_BASE}${normalized}` : normalized;
}

const ADMIN_MUTATION_KEY = 'grace_admin_last_mutation';

export function getLastAdminMutationAt(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = Number(window.localStorage.getItem(ADMIN_MUTATION_KEY) || '0');
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

export function markAdminMutation(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ADMIN_MUTATION_KEY, String(Date.now()));
  } catch {
    // ignore storage errors in restricted browsers
  }
}

export function hasRecentAdminMutation(maxAgeMs = 5 * 60 * 1000): boolean {
  const ts = getLastAdminMutationAt();
  if (!ts) return false;
  const delta = Date.now() - ts;
  return delta >= 0 && delta <= maxAgeMs;
}
