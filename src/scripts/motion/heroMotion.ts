import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getPrefs, isTouch } from './prefs';
import { getTier } from '../gl/quality';
import { createLoop } from '../gl/loop';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Hero motion.
 *  - 3D (WebGPU / WebGL2, motion allowed): the wordmark is rebuilt from 3D pixels (voxelScene.ts) that
 *    assemble on load and tilt with the pointer. The HTML <h1> stays for screen readers and search but
 *    is hidden visually.
 *  - Scroll (all tiers but reduced motion): the hero pins briefly; ARC and STEAD slide apart, the About
 *    section's dark tone opens between them, the pixels flake away and the lime asterisk bursts, then
 *    the page moves straight on to "Engineered for / attention.".
 *  - Static tier: the same split, on the HTML letters, with the asterisk fading.
 */
export function mountHeroMotion(root: HTMLElement): () => void {
  const prefs = getPrefs();
  if (prefs.reducedMotion) return () => {};

  const stage = root.querySelector<HTMLElement>('.hero__stage')!;
  const word = root.querySelector<HTMLElement>('.hero__word')!;
  const parts = Array.from(root.querySelectorAll<HTMLElement>('.hero__part'));
  const star = word.querySelector<HTMLElement>('.star');
  const open = root.querySelector<HTMLElement>('.hero__open')!;
  const glow = root.querySelector<HTMLElement>('.hero__glow')!;
  const fading = [root.querySelector('.hero__lead'), root.querySelector('.hero__foot'), root.querySelector('.hero__ticker > *')].filter(Boolean) as HTMLElement[];

  let disposed = false;
  let has3d = false;
  let progress = 0, split = 0;

  /* ---------- Geometry (layout offsets, so transforms don't skew it) ---------- */
  let arcRight = 0, vaneLeft = 0;
  const measure = () => {
    const a = parts[0], b = parts[parts.length - 1];
    arcRight = word.offsetLeft + a.offsetLeft + a.offsetWidth;
    vaneLeft = word.offsetLeft + b.offsetLeft;
  };

  const about = document.querySelector<HTMLElement>('[data-section="about-reveal"]');
  const aboutPinned = () => !!about?.classList.contains('is-3d');
  // About starts underneath the pinned hero; its dark tone should take over the page only at the hand-over.
  if (about) about.dataset.toneStart = 'top 35%'; // hero p ≈ 0.5: its dark opening already fills the screen

  /* ---------- Scroll split ---------- */
  root.classList.add('is-split');
  const apply = (p: number) => {
    progress = p;
    const W = innerWidth;
    const e = easeInOut(span(p, 0.02, 0.4));
    const X = e * 0.6 * W;
    split = X;
    gsap.set(parts[0], { x: -X });
    gsap.set(parts[parts.length - 1], { x: X });
    if (star && !has3d) {
      gsap.set(star, { scale: 1 + 0.3 * span(p, 0.05, 0.4), autoAlpha: 1 - span(p, 0.45, 0.75) });
      star.style.color = p > 0.03 ? 'var(--c-accent)' : '';
    }
    const c = (arcRight + vaneLeft) / 2, g0 = Math.max(1, (vaneLeft - arcRight) / 2);
    const h = X + g0 * Math.min(1, X / g0);
    open.style.clipPath = h <= 0 ? 'inset(0 50% 0 50%)' : `inset(0 ${Math.max(0, W - (c + h))}px 0 ${Math.max(0, c - h)}px)`;
    glow.style.opacity = String(span(p, 0.15, 0.35) * (1 - span(p, 0.45, 0.7)));
    if (star) {
      const a = star.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      glow.style.left = `${a.left + a.width / 2 - sr.left}px`;
      glow.style.top = `${a.top + a.height / 2 - sr.top}px`;
    }
    // With the pinned About stage waiting underneath, the emptied dark hero fades and About is simply there.
    const handoff = aboutPinned() ? span(p, 0.84, 1) : 0;
    stage.style.opacity = handoff ? String(1 - handoff) : '';
    stage.style.visibility = handoff >= 1 ? 'hidden' : '';
    // ...and About, waiting underneath, fades up in its place (it is see-through until then).
    about?.style.setProperty('--handoff', String(handoff));
    const out = span(p, 0, 0.14);
    fading.forEach((el) => { el.style.opacity = String(1 - out); el.style.transform = out ? `translate3d(0, ${-36 * out}px, 0)` : ''; });
  };
  const st = ScrollTrigger.create({
    trigger: root, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => apply(self.progress),
    onRefresh: (self) => { measure(); apply(self.progress); },
  });
  // Phones fire resize whenever the toolbar slides in or out; only a width change moves the letters.
  let lastW = innerWidth;
  const onResize = () => { if (innerWidth === lastW && isTouch()) return; lastW = innerWidth; measure(); };
  window.addEventListener('resize', onResize);
  document.fonts?.ready.then(() => { if (!disposed) { measure(); ScrollTrigger.refresh(); } });
  measure();
  requestAnimationFrame(() => ScrollTrigger.refresh());

  /* ---------- 3D pixels ---------- */
  let cleanup3d = () => {};
  (async () => {
    const tier = await getTier();
    if (disposed || tier === 'static') return;
    await document.fonts?.load('800 100px "Inter Variable"').catch(() => {});
    if (disposed) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'hero__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(canvas);
    let scene: import('../gl/voxelScene').VoxelScene;
    try {
      const { createVoxelScene } = await import('../gl/voxelScene');
      scene = await createVoxelScene(canvas, tier);
    } catch (err) {
      canvas.remove();
      console.warn('[hero] 3D disabled:', err);
      return;
    }
    if (disposed) { scene.dispose(); canvas.remove(); return; }

    // Lay the pixels exactly over the HTML letters (measured without the scroll transforms).
    const layout = () => {
      const a = parts[0], b = parts[parts.length - 1];
      const wr = word.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      const left = wr.left + a.offsetLeft;
      const width = b.offsetLeft + b.offsetWidth - a.offsetLeft;
      const top = wr.top + a.offsetTop - sr.top;
      const s = star ?? b;
      scene.layout({ left, top, width, height: a.offsetHeight }, { left: wr.left + s.offsetLeft, width: s.offsetWidth });
    };
    layout();
    has3d = true;
    root.classList.add('has-3d');
    if (star) gsap.set(star, { clearProps: 'scale,opacity,visibility' });

    // Mouse: the word tilts towards the pointer. Touch: a finger only moves while scrolling, which made the word
    // lurch with every swipe, so it sways on its own instead (a slow figure-eight in render()).
    const touch = isTouch();
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
    let lastW3d = innerWidth;
    const onResize3d = () => { if (touch && innerWidth === lastW3d) return; lastW3d = innerWidth; scene.resize(); layout(); };
    if (!touch) window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize3d);
    const mo = new MutationObserver(() => scene.refreshColors());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Assemble once the first-visit preloader (if showing) has lifted.
    const pre = document.querySelector('.preloader');
    const go = () => scene.startIntro();
    if (pre && !pre.classList.contains('is-done')) document.addEventListener('av:loaded', go, { once: true });
    else go();

    const loop = createLoop(stage, (dt, t) => {
      if (touch) scene.setPointer(Math.sin(t * 0.45) * 0.55, Math.sin(t * 0.9) * 0.35);
      scene.render(dt, t, { split, p: progress });
    });
    loop.start();

    cleanup3d = () => {
      loop.dispose();
      mo.disconnect();
      document.removeEventListener('av:loaded', go);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize3d);
      scene.dispose();
      canvas.remove();
      root.classList.remove('has-3d');
    };
  })();

  return () => {
    disposed = true;
    cleanup3d();
    st.kill();
    window.removeEventListener('resize', onResize);
    root.classList.remove('is-split');
    if (about) { delete about.dataset.toneStart; about.style.removeProperty('--handoff'); }
    gsap.set(parts, { clearProps: 'x' });
    if (star) gsap.set(star, { clearProps: 'scale,opacity,visibility' });
    ([open, glow, star, stage, ...fading].filter(Boolean) as HTMLElement[]).forEach((el) => el.removeAttribute('style'));
  };
}
