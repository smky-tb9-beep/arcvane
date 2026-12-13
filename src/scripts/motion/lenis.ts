import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getPrefs } from './prefs';

gsap.registerPlugin(ScrollTrigger);
// Phones and tablets: the browser toolbar showing or hiding is not a real resize, so it must not
// re-measure every pin mid-swipe (that is what made pinned sections jump on touch).
ScrollTrigger.config({ ignoreMobileResize: true });

let lenis: Lenis | null = null;
const tick = (time: number) => lenis?.raf(time * 1000);

/** Smooth scrolling driven by GSAP's ticker, so ScrollTrigger and Lenis stay in sync. Null when disabled. */
export function initLenis(): Lenis | null {
  if (!getPrefs().smoothScroll) return null;
  lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4) });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export function destroyLenis(): void {
  gsap.ticker.remove(tick);
  lenis?.destroy();
  lenis = null;
}

export const getLenis = () => lenis;
