const CHUNK_RELOAD_STORAGE_KEY = 'grace_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name}: ${err.message}`
      : typeof err === 'string'
        ? err
        : String(err || '');

  return /chunkloaderror|loading\s+chunk|failed\s+to\s+fetch\s+dynamically\s+imported\s+module|importing\s+a\s+module\s+script\s+failed|unable\s+to\s+preload\s+css|error\s+loading\s+dynamically\s+imported\s+module/i.test(
    msg
  );
}

/**
 * Triggers at most one automatic reload within a 15s window when a stale-deploy
 * hashed JS/CSS chunk fails to load, preventing blank screens without reload loops.
 */
export function attemptSafeChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
    if (Number.isFinite(last) && now - last < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
