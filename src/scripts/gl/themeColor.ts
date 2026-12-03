/** Reads a colour token from the page's CSS (falls back when there is no document, e.g. in the poster script). */
export function themeColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
