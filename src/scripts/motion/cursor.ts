import { gsap } from 'gsap';
import { getPrefs } from './prefs';

/**
 * Lime dot cursor that grows over interactive elements, shows `[data-cursor="label"]` text,
 * and pulls `[data-magnetic]` elements toward the pointer. No-op on touch devices.
 */
export function initCursor(): () => void {
  const el = document.querySelector<HTMLElement>('.cursor');
  if (!el || getPrefs().touch) return () => {};
  const label = el.querySelector<HTMLElement>('.cursor__label')!;
  const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' });

  const move = (e: PointerEvent) => {
    el.classList.add('is-visible');
    xTo(e.clientX);
    yTo(e.clientY);
  };
  const over = (e: PointerEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('a, button, [data-cursor]');
    el.classList.toggle('is-hover', !!t);
    const text = t?.dataset.cursor ?? '';
    label.textContent = text;
    el.classList.toggle('has-label', !!text);
  };
  const leave = () => el.classList.remove('is-visible');

  const magnets = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];
  const mag = magnets.map((m) => {
    const mx = gsap.quickTo(m, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    const my = gsap.quickTo(m, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    const onMove = (e: PointerEvent) => {
      const r = m.getBoundingClientRect();
      mx((e.clientX - (r.left + r.width / 2)) * 0.3);
      my((e.clientY - (r.top + r.height / 2)) * 0.3);
    };
    const onLeave = () => { mx(0); my(0); };
    m.addEventListener('pointermove', onMove);
    m.addEventListener('pointerleave', onLeave);
    return () => { m.removeEventListener('pointermove', onMove); m.removeEventListener('pointerleave', onLeave); };
  });

  window.addEventListener('pointermove', move);
  document.addEventListener('pointerover', over);
  document.documentElement.addEventListener('pointerleave', leave);
  return () => {
    window.removeEventListener('pointermove', move);
    document.removeEventListener('pointerover', over);
    document.documentElement.removeEventListener('pointerleave', leave);
    mag.forEach((off) => off());
  };
}
