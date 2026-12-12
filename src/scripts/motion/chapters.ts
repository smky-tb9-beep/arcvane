import { getLenis } from './lenis';
import { track } from './analytics';

/**
 * Home chapters. Positions are measured from the page (and re-measured on resize / late layout), then
 * one scroll handler drives everything:
 *  - the active chapter (the section that holds the middle of the screen),
 *  - the lime asterisk, which travels continuously between the chapter ticks,
 *  - the "next up" pill, which names and teases the next chapter and jumps to it.
 * The rail and pill stay hidden during the hero and the pill hides on the last chapter.
 */
/** Whether the first opaque background under (x, y), ignoring the rail and pill, is dark. */
function isDarkBehind(x: number, y: number): boolean {
  const els = document.elementsFromPoint(x, y);
  for (const el of [...els, document.documentElement]) {
    if (el.closest('.chapters')) continue;
    const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(getComputedStyle(el).backgroundColor);
    if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) continue;
    const [r, g, b] = [m[1], m[2], m[3]].map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110;
  }
  return false;
}

export function mountChapters(): () => void {
  const nav = document.querySelector<HTMLElement>('[data-chapters]');
  const pill = document.querySelector<HTMLAnchorElement>('[data-nextup]');
  if (!nav || !pill) return () => {};
  const star = nav.querySelector<HTMLElement>('.chapters__star')!;
  const hero = document.querySelector<HTMLElement>('[data-section="hero"]');

  type Ch = { li: HTMLElement; el: HTMLElement; id: string; label: string; hook: string; start: number };
  const chs: Ch[] = [];
  nav.querySelectorAll<HTMLElement>('.chapters__item').forEach((li) => {
    const id = li.dataset.target!;
    const el = document.querySelector<HTMLElement>(`main [data-section="${id}"]`);
    if (!el) { li.hidden = true; return; }
    li.hidden = false;
    chs.push({ li, el, id, label: li.querySelector('.chapters__label')!.textContent || id, hook: li.dataset.hook || '', start: 0 });
  });
  if (!chs.length) return () => {};
  chs.forEach((c, i) => { c.li.querySelector('.chapters__num')!.textContent = String(i + 1).padStart(2, '0'); });
  nav.classList.add('is-ready');

  const pageY = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  let heroEnd = 0, tickY: number[] = [];
  const measure = () => {
    heroEnd = hero ? pageY(hero) + hero.offsetHeight - innerHeight : 0;
    chs.forEach((c, i) => {
      // A chapter starts when its section reaches the middle of the screen; the first one (which
      // starts underneath the pinned hero) starts when the hero hands over.
      c.start = i === 0 ? Math.max(heroEnd, pageY(c.el) - innerHeight * 0.5) : Math.max(chs[i - 1].start + 1, pageY(c.el) - innerHeight * 0.5);
    });
    const top = nav.getBoundingClientRect().top;
    tickY = chs.map((c) => { const r = c.li.querySelector('.chapters__tick')!.getBoundingClientRect(); return r.top + r.height / 2 - top; });
    update();
  };

  let active = -2;
  let peekTimer = 0;
  const update = () => {
    const y = scrollY;
    const on = y >= heroEnd - innerHeight * 0.1;
    nav.classList.toggle('is-on', on);

    let i = -1;
    for (let k = 0; k < chs.length; k++) if (y >= chs[k].start) i = k;
    // Asterisk: between the ticks of the current and the next chapter, by how far through we are.
    let pos = tickY[0] ?? 0;
    if (i >= 0) {
      const a = chs[i].start, b = i + 1 < chs.length ? chs[i + 1].start : document.documentElement.scrollHeight - innerHeight;
      const f = Math.min(1, Math.max(0, (y - a) / Math.max(1, b - a)));
      pos = i + 1 < chs.length ? tickY[i] + (tickY[i + 1] - tickY[i]) * f : tickY[i];
    }
    star.style.transform = `translate3d(0, ${pos}px, 0) rotate(${y * 0.15}deg)`;

    if (i !== active) {
      active = i;
      chs.forEach((c, k) => {
        c.li.classList.toggle('is-active', k === i);
        c.li.classList.toggle('is-done', k < i);
        const link = c.li.querySelector('a')!;
        if (k === i) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
      });
      const next = chs[i + 1];
      if (next) {
        pill.querySelector('.nextup__title')!.textContent = `${String(i + 2).padStart(2, '0')} ${next.label}`;
        pill.querySelector('.nextup__hook')!.textContent = next.hook;
        pill.href = `#${next.id}`;
        pill.dataset.target = String(i + 1);
        // Name the next chapter for a moment as a new one starts, then fold back to the arrow.
        pill.classList.add('is-peek');
        clearTimeout(peekTimer);
        peekTimer = window.setTimeout(() => pill.classList.remove('is-peek'), 3200);
      }
    }
    // The pill shows once the visitor is into the page, never on the last chapter or over the footer.
    const footer = document.querySelector('.footer');
    const nearEnd = footer ? footer.getBoundingClientRect().top < innerHeight : false;
    pill.classList.toggle('is-on', on && i >= 0 && i + 1 < chs.length && !nearEnd);
  };

  const go = (k: number, from: 'rail' | 'nextup') => {
    const c = chs[k];
    if (!c) return;
    track(from === 'rail' ? 'chapter_click' : 'next_click', { chapter: c.id });
    // Land a little past the chapter's start so its own entrance has begun.
    const target = c.start + innerHeight * 0.5 + 2;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target, { duration: 1.4 });
    else scrollTo({ top: target, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const onNav = (e: MouseEvent) => {
    const li = (e.target as Element).closest<HTMLElement>('.chapters__item');
    if (!li) return;
    e.preventDefault();
    go(chs.findIndex((c) => c.li === li), 'rail');
  };
  const onPill = (e: MouseEvent) => { e.preventDefault(); go(Number(pill.dataset.target), 'nextup'); };
  nav.addEventListener('click', onNav);
  pill.addEventListener('click', onPill);

  /* ---------- Tracking: each section once per visit, and 25/50/75/100% scroll depth ---------- */
  const seen = new Set<string>();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const id = (en.target as HTMLElement).dataset.section!;
      if (en.isIntersecting && !seen.has(id)) { seen.add(id); track('section_view', { section: id }); }
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll<HTMLElement>('main [data-section]').forEach((s) => io.observe(s));
  const depths = [25, 50, 75, 100];
  const sent = new Set<number>();
  const depth = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const pct = max > 0 ? (scrollY / max) * 100 : 100;
    depths.forEach((d) => { if (pct >= d - 1 && !sent.has(d)) { sent.add(d); track('scroll_depth', { percent: d }); } });
  };

  // Light or dark marks: read the first solid background behind the rail's labels (falling back to the
  // page backdrop). Polled, because section colours fade in after the scroll that triggers them.
  const shade = () => { if (nav.classList.contains('is-on')) nav.classList.toggle('is-dark', isDarkBehind(innerWidth - 70, innerHeight / 2)); };
  const shadeTimer = window.setInterval(shade, 350);

  let raf = 0;
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); depth(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure);
  // Pinned sections change the page height after their scripts start: measure again once things settle.
  const ro = new ResizeObserver(() => measure());
  ro.observe(document.body);
  measure();

  return () => {
    clearInterval(shadeTimer);
    clearTimeout(peekTimer);
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', measure);
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    nav.removeEventListener('click', onNav);
    pill.removeEventListener('click', onPill);
    nav.classList.remove('is-on', 'is-ready');
    pill.classList.remove('is-on');
  };
}
