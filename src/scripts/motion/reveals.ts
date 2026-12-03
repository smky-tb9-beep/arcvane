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

    initHeadings(root);
    initCounters(root);
    initServiceRows(root);
  });
  return () => ctx.revert();
}

/** Big headings build in letter by letter (a flip up from below), then the asterisk spins once. */
const HEADINGS = '.mega-title, .split__title, .hero__word, .svc-hero__title';
const SKIP = '.about__title, .done__title, .next__title';

function revealChars(el: HTMLElement, opts: { scroll: boolean; delay?: number }) {
  const star = el.querySelector<HTMLElement>('.star');
  const split = SplitText.create(el, { type: 'words,chars', aria: el.hasAttribute('aria-label') ? 'none' : 'auto' });
  gsap.set(el, { perspective: 900 });
  const tl = gsap.timeline({
    delay: opts.delay ?? 0,
    scrollTrigger: opts.scroll ? { trigger: el, start: 'top 88%' } : undefined,
  });
  tl.from(split.chars, {
    yPercent: 90, rotateX: -95, autoAlpha: 0, transformOrigin: '50% 100% -0.2em',
    duration: 1.1, ease: 'expo.out', stagger: { each: 0.035, from: 'start' },
  });
  if (star) tl.fromTo(star, { rotate: 0 }, { rotate: 360, duration: 1.2, ease: 'expo.inOut' }, '-=0.7');
}

function initHeadings(root: ParentNode) {
  root.querySelectorAll<HTMLElement>(HEADINGS).forEach((el) => {
    if (el.matches(SKIP) || !el.matches('h1, h2')) return;
    if (el.matches('.hero__word')) {
      // The hero wordmark plays on load, after the intro preloader (first visit) has lifted.
      const play = () => revealChars(el, { scroll: false, delay: 0.15 });
      if (document.querySelector('.preloader')) document.addEventListener('av:loaded', play, { once: true });
      else play();
      return;
    }
    revealChars(el, { scroll: true });
  });
}

/** Metric values roll up from zero ("24h" counts to 24 and keeps its suffix). */
function initCounters(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.metric__value[data-count]').forEach((el) => {
    const m = /^(\d+)(.*)$/.exec(el.dataset.count ?? '');
    if (!m) return;
    const end = Number(m[1]), suffix = m[2];
    el.setAttribute('aria-label', el.dataset.count!);
    const v = { n: 0 };
    gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%' } })
      .from(el, { yPercent: 40, autoAlpha: 0, duration: 0.9, ease: 'expo.out' }, 0)
      .to(v, { n: end, duration: Math.min(2.2, 0.8 + end / 60), ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(v.n) + suffix; } }, 0);
  });
}

/** Service rows slide in from the right with a slight skew that straightens as they land. */
function initServiceRows(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.svc__item').forEach((el) => {
    gsap.from(el, {
      xPercent: 8, skewX: -8, autoAlpha: 0, duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
}
