export function isCoarseOrMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const smallScreen = window.innerWidth < 768;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return smallScreen || coarsePointer;
}

export function isMobileScreenWidth(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}
