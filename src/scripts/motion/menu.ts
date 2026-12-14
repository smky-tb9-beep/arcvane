import type Lenis from 'lenis';
import { gsap } from 'gsap';
import { getPrefs } from './prefs';

/**
 * The header pill. Opening it stretches the pill (width, then height) into the menu panel and
 * the links rise in; closing folds it back to the pill. Escape and the scrim close it, focus is
 * kept inside while it is open, and returns to the Menu button when it closes.
 */
export function initMenu(lenis: Lenis | null): () => void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const dialog = document.querySelector<HTMLElement>('[data-menu]');
  const morph = document.querySelector<HTMLElement>('[data-morph]');
  const scrim = document.querySelector<HTMLElement>('[data-menu-scrim]');
  if (!toggle || !dialog || !morph) return () => {};

  const reduced = getPrefs().reducedMotion;
  const items = () => [...dialog.querySelectorAll<HTMLElement>('[data-menu-item]')];
  const focusables = () => [...dialog.querySelectorAll<HTMLElement>('a, button')];
  let open = false;
  let closed = { w: 0, h: 0 };
  let tl: gsap.core.Timeline | null = null;

  const openWidth = () => {
    const gutter = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter')) || 16;
    return Math.max(closed.w, Math.min(520, innerWidth - gutter * 2));
  };

  const setOpen = (next: boolean, focus = true) => {
    if (next === open) return;
    open = next;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.classList.toggle('menu-open', open);
    tl?.kill();

    if (open) {
      closed = { w: morph.offsetWidth, h: morph.offsetHeight };
      dialog.hidden = false;
      const w = openWidth();
      morph.style.width = w + 'px';
      morph.style.height = 'auto';
      const h = morph.offsetHeight;
      tl = gsap.timeline({ onComplete: () => { morph.style.height = 'auto'; } })
        .fromTo(morph, { width: closed.w, height: closed.h, borderRadius: 26 },
          { width: w, height: h, borderRadius: 30, duration: reduced ? 0 : 0.8, ease: 'expo.out' }, 0)
        .fromTo(items(), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: reduced ? 0 : 0.7, ease: 'expo.out', stagger: 0.045 }, reduced ? 0 : 0.12);
      lenis?.stop();
      if (focus) focusables()[0]?.focus({ preventScroll: true }); // the pill clips its content while it grows: don't let focus scroll it
    } else {
      const from = { w: morph.offsetWidth, h: morph.offsetHeight };
      tl = gsap.timeline({
        onComplete: () => { dialog.hidden = true; gsap.set(morph, { clearProps: 'width,height,borderRadius' }); gsap.set(items(), { clearProps: 'all' }); },
      })
        .to(items(), { opacity: 0, y: -10, duration: reduced ? 0 : 0.18, ease: 'power2.in', stagger: { each: 0.02, from: 'end' } }, 0)
        .fromTo(morph, { width: from.w, height: from.h }, { width: closed.w, height: closed.h, borderRadius: 26, duration: reduced ? 0 : 0.6, ease: 'expo.inOut' }, reduced ? 0 : 0.1);
      lenis?.start();
      if (focus) toggle.focus({ preventScroll: true });
    }
  };

  const onToggle = () => setOpen(!open);
  const onScrim = () => setOpen(false);
  // Focus moving inside the clipped pill must never leave its content scrolled.
  const onScroll = () => { if (morph.scrollTop) morph.scrollTop = 0; };
  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return; }
    if (e.key === 'Tab') {
      const f = [toggle, ...focusables()];
      const i = f.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
      e.preventDefault();
      f[next].focus({ preventScroll: true });
    }
  };
  const onResize = () => { if (open) { morph.style.width = openWidth() + 'px'; morph.style.height = 'auto'; } };

  toggle.addEventListener('click', onToggle);
  toggle.dataset.ready = '1'; // the animated menu is in charge; the plain fallback in Nav.astro stands down
  morph.addEventListener('scroll', onScroll);
  scrim?.addEventListener('click', onScrim);
  document.addEventListener('keydown', onKey);
  addEventListener('resize', onResize);
  return () => {
    tl?.kill();
    toggle.removeEventListener('click', onToggle);
    morph.removeEventListener('scroll', onScroll);
    scrim?.removeEventListener('click', onScrim);
    document.removeEventListener('keydown', onKey);
    removeEventListener('resize', onResize);
    document.documentElement.classList.remove('menu-open');
    delete toggle.dataset.ready;
    lenis?.start();
  };
}
