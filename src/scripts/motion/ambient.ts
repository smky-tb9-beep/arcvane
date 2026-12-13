import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getPrefs } from './prefs';

/*
 * Ambient layers that sit behind or beside every page:
 *  - Section tones: the <html> backdrop fades to the tone of the section in the middle of the screen.
 *  - Living field: a faint dot grid on a fixed canvas that drifts, parallaxes with scroll and bends
 *    away from the cursor. Static with reduced motion, no cursor response on touch.
 *  - Progress rail: a thin vertical line on the right that fills as you scroll.
 */

const root = document.documentElement;

/* ---------- Living background field (one instance for the whole visit) ---------- */

let fieldStarted = false;

function startField(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('.bg-field');
  if (!canvas || fieldStarted) return;
  const g = canvas.getContext('2d');
  if (!g) return;
  fieldStarted = true;

  const prefs = getPrefs();
  const GAP = 30;
  const RADIUS = 170;
  // Phones and tablets: a lighter field (lower resolution, 30 fps) so it never competes with scrolling.
  const dpr = Math.min(devicePixelRatio || 1, prefs.touch ? 1.5 : 2);
  let w = 0, h = 0;
  let dot = 'rgba(0,0,0,0.2)';
  let accent = '#9cff33';
  const mouse = { x: -9999, y: -9999, sx: -9999, sy: -9999, on: false };

  const readColors = () => {
    // The dot colour follows the tone in view: read it from the section under the screen centre.
    const probe = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest<HTMLElement>('[data-tone]') ?? root;
    const cs = getComputedStyle(probe);
    dot = cs.getPropertyValue('--field-dot').trim() || dot;
    accent = cs.getPropertyValue('--c-accent').trim() || accent;
  };
  const resize = () => {
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (t: number) => {
    g.clearRect(0, 0, w, h);
    mouse.sx += (mouse.x - mouse.sx) * 0.12;
    mouse.sy += (mouse.y - mouse.sy) * 0.12;
    const scroll = prefs.reducedMotion ? 0 : scrollY * 0.12;
    const oy = -(scroll % GAP);
    const row0 = Math.floor(scroll / GAP);
    g.fillStyle = dot;
    const near: [number, number, number][] = [];
    for (let j = -1; j * GAP + oy < h + GAP; j++) {
      const gy = j + row0;
      for (let i = -1; i * GAP < w + GAP; i++) {
        // Slow drift: each dot sways on its own phase.
        let x = i * GAP + Math.sin(t * 0.35 + gy * 0.45 + i * 0.12) * 3;
        let y = j * GAP + oy + Math.cos(t * 0.3 + i * 0.4 + gy * 0.1) * 3;
        let r = 1;
        if (mouse.on) {
          const dx = x - mouse.sx, dy = y - mouse.sy;
          const d = Math.hypot(dx, dy);
          if (d < RADIUS) {
            const f = 1 - d / RADIUS;
            const push = f * f * 22;
            x += (dx / (d || 1)) * push; y += (dy / (d || 1)) * push;
            r = 1 + f * 1.4;
            if (f > 0.35) { near.push([x, y, r]); continue; }
          }
        }
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // Dots closest to the cursor light up in the accent colour.
    if (near.length) {
      g.fillStyle = accent;
      g.globalAlpha = 0.75;
      for (const [x, y, r] of near) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
    }
  };

  resize();
  readColors();
  addEventListener('resize', () => { resize(); if (prefs.reducedMotion) draw(0); });
  new MutationObserver(() => { readColors(); if (prefs.reducedMotion) draw(0); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-backdrop'] });
  document.addEventListener('astro:page-load', () => requestAnimationFrame(readColors));

  if (prefs.reducedMotion) { draw(0); return; }
  if (!prefs.touch) {
    addEventListener('pointermove', (e) => {
      if (!mouse.on) { mouse.sx = e.clientX; mouse.sy = e.clientY; }
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    }, { passive: true });
    document.addEventListener('pointerleave', () => { mouse.on = false; });
  }
  let raf = 0;
  let lastDraw = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (prefs.touch && now - lastDraw < 32) return;
    lastDraw = now;
    draw(now / 1000);
  };
  raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
}

/* ---------- Section tones + progress rail (set up for each page) ---------- */

export function initAmbient(): () => void {
  startField();
  const triggers: ScrollTrigger[] = [];

  // The footer takes the tone of the page's last section, so it never shows dark text on a dark backdrop.
  const sections = [...document.querySelectorAll<HTMLElement>('main [data-tone]')];
  const footer = document.querySelector<HTMLElement>('.footer');
  const lastEl = document.querySelector('main')?.lastElementChild as HTMLElement | null;
  const endTone = lastEl?.dataset.tone;
  if (footer) { if (endTone) footer.dataset.tone = endTone; else delete footer.dataset.tone; }

  const setBackdrop = (tone?: string) => { if (tone) root.dataset.backdrop = tone; else delete root.dataset.backdrop; };
  setBackdrop();
  sections.forEach((el) => {
    triggers.push(ScrollTrigger.create({
      // The last section keeps its tone through the footer to the end of the page.
      trigger: el, start: () => el.dataset.toneStart || 'top 55%', // a section can ask to take over later
      ...(el === lastEl && endTone && footer ? { endTrigger: footer, end: 'bottom top' } : { end: 'bottom 55%' }),
      onToggle: (self) => { if (self.isActive) setBackdrop(el.dataset.tone); else if (root.dataset.backdrop === el.dataset.tone) setBackdrop(); },
    }));
  });
  // A neighbour that becomes active on the same scroll tick may have been reset by the one leaving.
  triggers.push(ScrollTrigger.create({ start: 0, end: 'max', onUpdate: () => {
    const active = triggers.find((t) => t.isActive && t.trigger && (t.trigger as HTMLElement).dataset.tone);
    const tone = active ? (active.trigger as HTMLElement).dataset.tone : undefined;
    if (tone !== root.dataset.backdrop) setBackdrop(tone);
  } }));

  // Progress rail.
  const rail = document.querySelector<HTMLElement>('.progress');
  const fill = rail?.querySelector<HTMLElement>('.progress__fill');
  const dot = rail?.querySelector<HTMLElement>('.progress__dot');
  if (rail && fill && dot) {
    const tall = document.documentElement.scrollHeight > innerHeight * 1.6;
    rail.classList.toggle('is-on', tall);
    if (tall) triggers.push(ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => { fill.style.transform = `scaleY(${self.progress})`; dot.style.top = `${self.progress * 100}%`; },
    }));
  }

  return () => { triggers.forEach((t) => t.kill()); setBackdrop(); };
}
