import type { Viewer } from 'cesium';

const ZERO_DIM_ERROR_RE =
  /expected\s+(width|height)\s+to\s+be\s+greater\s+than\s+0|drawingbuffer|viewport\s+(width|height)|width\s+must\s+be\s+greater\s+than\s+0|height\s+must\s+be\s+greater\s+than\s+0/i;

export function hasPositiveSize(el: HTMLElement | null | undefined): boolean {
  if (!el) return false;
  return el.clientWidth > 0 && el.clientHeight > 0;
}

export function isPageVisible(): boolean {
  return typeof document === 'undefined' || !document.hidden;
}

export function isZeroDimensionRenderError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return ZERO_DIM_ERROR_RE.test(msg);
}

export function canRenderCesium(
  viewer: Viewer | null | undefined,
  container: HTMLElement | null | undefined
): boolean {
  return Boolean(viewer && !viewer.isDestroyed() && isPageVisible() && hasPositiveSize(container));
}

/**
 * Safely calls viewer.resize() only when the container has non-zero dimensions
 * and the tab is visible, preventing Cesium DeveloperError ("Expected width to
 * be greater than 0, actual value was 0").
 */
export function safeResizeCesiumViewer(
  viewer: Viewer | null | undefined,
  container: HTMLElement | null | undefined
): boolean {
  if (!canRenderCesium(viewer, container)) return false;
  try {
    viewer!.resize();
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely triggers viewer.scene.requestRender() only when the viewport can render.
 */
export function safeRequestRender(
  viewer: Viewer | null | undefined,
  container: HTMLElement | null | undefined
): boolean {
  if (!canRenderCesium(viewer, container)) return false;
  try {
    viewer!.scene.requestRender();
    return true;
  } catch {
    return false;
  }
}
