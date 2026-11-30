import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';
import { drawScreen, DESIGN_W, DESIGN_H, POSTER_T } from './screenDraw';

/**
 * The device "screen": the animated service dashboard (see screenDraw.ts) as a texture.
 * The clock starts at the poster frame so the 3D device picks up exactly where the poster left off.
 */
export function createScreenTexture(scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(DESIGN_W * scale);
  canvas.height = Math.round(DESIGN_H * scale);
  const g = canvas.getContext('2d')!;
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  let acc = 0;

  const draw = (t: number) => {
    drawScreen(g, canvas.width, canvas.height, t + POSTER_T);
    tex.needsUpdate = true;
  };

  draw(0);
  return {
    texture: tex,
    /** Redraws at ~30 fps. */
    update(dt: number, t: number) {
      acc += dt;
      if (acc < 1 / 30) return;
      acc = 0;
      draw(t);
    },
    dispose() { tex.dispose(); },
  };
}
