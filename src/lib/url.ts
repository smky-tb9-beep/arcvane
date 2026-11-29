const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

/** Join a base path and an internal path with exactly one slash. External, mailto and hash links pass through. */
export function joinBase(base: string, path: string): string {
  if (EXTERNAL.test(path)) return path;
  const b = base.endsWith('/') ? base : `${base}/`;
  return b + path.replace(/^\/+/, '');
}

/** Internal link or asset URL under the configured Astro base (GitHub Pages sub-path or domain root). */
export const withBase = (path: string): string => joinBase(import.meta.env.BASE_URL, path);
