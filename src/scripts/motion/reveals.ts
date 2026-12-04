import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { getPrefs } from './prefs';
import { initServiceDial } from './serviceDial';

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
  });
  const offDial = initServiceDial(root);
  return () => { offDial(); ctx.revert(); };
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
      // The hero plays its own quiet intro on load, after the first-visit preloader has lifted.
      // With the preloader it starts as the overlay lifts away, so the rise is actually seen.
      const pre = document.querySelector('.preloader');
      if (pre && !pre.classList.contains('is-done')) {
        gsap.set(el, { autoAlpha: 0 }); // keep the wordmark hidden under the overlay until its intro
        document.addEventListener('av:loaded', () => heroIntro(el, 0.35), { once: true });
      } else heroIntro(el, 0.1);
      return;
    }
    revealChars(el, { scroll: true });
  });
}

/**
 * Minimal hero intro: the two halves of the wordmark rise out of a mask, the asterisk turns into
 * place, then the device and the small print fade up. Everything ends exactly at its CSS state.
 */
function heroIntro(word: HTMLElement, delay = 0) {
  const hero = word.closest<HTMLElement>('.hero');
  if (!hero) return;
  const parts = word.querySelectorAll('.hero__part');
  const star = word.querySelector('.star');
  const foot = hero.querySelectorAll('.hero__intro, .hero__cta, .hero__meta');
  const ease = 'power4.out';
  gsap.timeline({ delay, onComplete: () => { gsap.set(word, { clearProps: 'clipPath' }); } })
    .set(word, { autoAlpha: 1, clipPath: 'inset(-30% -5% 0% -5%)' })
    .from(parts, { yPercent: 110, duration: 1.6, ease, stagger: 0.14 }, 0)
    .from(star, { yPercent: 110, rotate: -180, scale: 0.4, duration: 1.7, ease }, 0.2)
    .from(hero.querySelector('.hero__ticker'), { autoAlpha: 0, y: -12, duration: 1.2, ease, clearProps: 'transform,opacity,visibility' }, 0.6)
    .from(hero.querySelector('.hero__poster'), { autoAlpha: 0, marginTop: 120, duration: 1.6, ease, clearProps: 'opacity,visibility,marginTop' }, 0.55)
    .from(foot, { autoAlpha: 0, y: 24, duration: 1.2, ease, stagger: 0.1, clearProps: 'transform,opacity,visibility' }, 0.9);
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

