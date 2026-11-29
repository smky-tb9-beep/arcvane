import { getTier } from './quality';
import { createLoop } from './loop';

/** Mounts the liquid form into `root` showing service shape `index`. Static tier renders nothing (decorative). */
export function mountLiquid(root: HTMLElement, index: number): () => void {
  let disposed = false;
  let cleanup = () => {};
  (async () => {
    const tier = await getTier();
    if (disposed || tier === 'static') return;
    const canvas = document.createElement('canvas');
    canvas.className = 'liquid__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    root.appendChild(canvas);
    let scene: import('./liquidScene').LiquidScene;
    try {
      const { createLiquidScene } = await import('./liquidScene');
      scene = await createLiquidScene(canvas, tier);
    } catch (err) {
      canvas.remove();
      console.warn('[liquid] 3D disabled:', err);
      return;
    }
    if (disposed) { scene.dispose(); canvas.remove(); return; }
    scene.setMorph(index);
    const onMove = (e: PointerEvent) => scene.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    const onResize = () => scene.resize();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('resize', onResize);
    const loop = createLoop(root, (dt, t) => scene.render(dt, t));
    loop.start();
    cleanup = () => {
      loop.dispose();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      scene.dispose();
      canvas.remove();
    };
  })();
  return () => { disposed = true; cleanup(); };
}
