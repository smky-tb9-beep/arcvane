import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage } from './transitions';
import { initLenis, destroyLenis } from './lenis';
import { initReveals } from './reveals';
import { initCursor } from './cursor';
import { initMenu } from './menu';

// The preloader plays once per session: strip it from incoming pages before they are swapped in.
document.addEventListener('astro:before-swap', (e) => {
  let seen = false;
  try { seen = !!sessionStorage.getItem('av-loaded'); } catch { seen = false; }
  if (seen) (e as Event & { newDocument: Document }).newDocument.querySelector('.preloader')?.remove();
});

onPage(() => {
  const lenis = initLenis();
  const offReveals = initReveals();
  const offCursor = initCursor();
  const offMenu = initMenu(lenis);
  requestAnimationFrame(() => ScrollTrigger.refresh());
  return () => {
    offReveals();
    offCursor();
    offMenu();
    ScrollTrigger.getAll().forEach((t) => t.kill());
    destroyLenis();
  };
});
