import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage } from './transitions';
import { initLenis, destroyLenis } from './lenis';
import { initReveals } from './reveals';
import { initCursor } from './cursor';
import { initMenu } from './menu';
import { initAmbient } from './ambient';

// The preloader plays once per session: strip it from incoming pages before they are swapped in.
document.addEventListener('astro:before-swap', (e) => {
  let seen = false;
  try { seen = !!sessionStorage.getItem('av-loaded'); } catch { seen = false; }
  if (seen) (e as Event & { newDocument: Document }).newDocument.querySelector('.preloader')?.remove();
});

const noop = () => {};
function safe<T>(start: () => T, fallback: T): T {
  try { return start(); } catch (err) { console.warn('[boot]', err); return fallback; }
}

onPage(() => {
  // A visit that starts on any page other than Home has no preloader: count the intro as seen,
  // so navigating to Home later doesn't replay it over an already-loaded site.
  if (!document.querySelector('.preloader')) {
    try { sessionStorage.setItem('av-loaded', '1'); } catch { /* storage unavailable */ }
  }
  // Each part starts on its own: one failing in an unusual browser (a missing API, a blocked
  // storage call) must never take the menu or the rest of the page down with it.
  const lenis = safe(() => initLenis(), null);
  const offMenu = safe(() => initMenu(lenis), noop);
  const offReveals = safe(() => initReveals(), noop);
  const offCursor = safe(() => initCursor(), noop);
  const offAmbient = safe(() => initAmbient(), noop);
  requestAnimationFrame(() => ScrollTrigger.refresh());
  return () => {
    for (const off of [offReveals, offCursor, offMenu, offAmbient]) safe(off, undefined);
    ScrollTrigger.getAll().forEach((t) => t.kill());
    destroyLenis();
  };
});
