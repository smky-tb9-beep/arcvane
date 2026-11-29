import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getTier } from './quality';
import { createLoop } from './loop';

gsap.registerPlugin(ScrollTrigger);

/**
 * Mounts the hero's 3D device. Static tier (reduced motion, no GPU, low memory) keeps the poster
 * and never downloads three.js — the scene module is imported dynamically only for high/medium.
 */
export function mountHero(root: HTMLElement): () => void {
  let disposed = false;
  let cleanup = () => {};
  const stage = root.querySelector<HTMLElement>('.hero__stage')!;

  (async () => {
    const tier = await getTier();
    if (disposed || tier === 'static') return;
    let scene: import('./heroScene').HeroScene;
    const canvas = document.createElement('canvas');
    canvas.className = 'hero__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(canvas);
    try {
      const { createHeroScene } = await import('./heroScene');
      scene = await createHeroScene(canvas, tier);
    } catch (err) {
      // GPU init failed (blocked context, driver issue): keep the poster.
      canvas.remove();
      console.warn('[hero] 3D disabled:', err);
      return;
    }
    if (disposed) { scene.dispose(); canvas.remove(); return; }

    root.classList.add('has-3d');
    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom', scrub: true,
      onUpdate: (self) => scene.setProgress(self.progress),
    });
    const onMove = (e: PointerEvent) => scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    const onResize = () => scene.resize();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('resize', onResize);
    const loop = createLoop(stage, (dt, t) => scene.render(dt, t));
    loop.start();

    cleanup = () => {
      loop.dispose();
      st.kill();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      scene.dispose();
      canvas.remove();
      root.classList.remove('has-3d');
    };
  })();

  return () => { disposed = true; cleanup(); };
}
