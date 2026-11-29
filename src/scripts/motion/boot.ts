import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage } from './transitions';
import { initLenis, destroyLenis } from './lenis';
import { initReveals } from './reveals';
import { initCursor } from './cursor';
import { initMenu } from './menu';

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
