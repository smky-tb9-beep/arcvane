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

onPage(() => {
  // A visit that starts on any page other than Home has no preloader: count the intro as seen,
  // so navigating to Home later doesn't replay it over an already-loaded site.
  if (!document.querySelector('.preloader')) {
    try { sessionStorage.setItem('av-loaded', '1'); } catch { /* storage unavailable */ }
  }
  const lenis = initLenis();
  const offReveals = initReveals();
  const offCursor = initCursor();
  const offMenu = initMenu(lenis);
  const offAmbient = initAmbient();
  requestAnimationFrame(() => ScrollTrigger.refresh());
  return () => {
    offReveals();
    offCursor();
    offMenu();
    offAmbient();
    ScrollTrigger.getAll().forEach((t) => t.kill());
    destroyLenis();
  };
});
