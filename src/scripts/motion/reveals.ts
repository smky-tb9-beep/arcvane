import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { getPrefs } from './prefs';

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * `[data-reveal]`         → lines slide up from a mask as they enter the viewport.
 * `[data-reveal="fade"]`  → simple fade + rise (for blocks, images, cards).
 * Returns a cleanup that reverts splits and kills triggers.
 */
export function initReveals(root: ParentNode = document): () => void {
  if (getPrefs().reducedMotion) return () => {};
  const ctx = gsap.context(() => {
    root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      if (el.dataset.reveal === 'fade') {
        gsap.from(el, { autoAlpha: 0, y: 40, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
        return;
      }
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        aria: 'none', // the split pieces stay as real text; an aria-label on <p> is invalid ARIA
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.08,
            scrollTrigger: { trigger: el, start: 'top 90%' },
          }),
      });
    });
  });
  return () => ctx.revert();
}
