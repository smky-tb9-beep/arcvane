import { WebGPURenderer } from 'three/webgpu';
import type { Tier } from './quality';

export type GL = { renderer: WebGPURenderer; backend: 'webgpu' | 'webgl2'; dispose(): void };

/**
 * One renderer per canvas. Uses WebGPU when available, otherwise three's WebGL2 backend;
 * TSL materials run unchanged on both. Sets `canvas.dataset.backend` for tests and debugging.
 */
export async function createRenderer(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>): Promise<GL> {
  const hasWebGPU = 'gpu' in navigator;
  const renderer = new WebGPURenderer({ canvas, antialias: tier === 'high', alpha: true, forceWebGL: !hasWebGPU || tier === 'medium' });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier === 'high' ? 2 : 1.25));
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  canvas.dataset.backend = backend;
  return {
    renderer,
    backend,
    dispose() {
      renderer.setAnimationLoop(null);
      renderer.dispose();
      delete canvas.dataset.backend;
    },
  };
}
