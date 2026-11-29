import { WebGPURenderer } from 'three/webgpu';
import type { Tier } from './quality';

export type GL = { renderer: WebGPURenderer; backend: 'webgpu' | 'webgl2'; dispose(): void };

/** Force the browser to free a WebGL context now instead of waiting for garbage collection. */
export function loseContext(ctx: WebGL2RenderingContext | WebGLRenderingContext | null | undefined): void {
  try { ctx?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* already lost */ }
}

/**
 * One renderer per canvas. Uses WebGPU when available, otherwise three's WebGL2 backend;
 * TSL materials run unchanged on both. Sets `canvas.dataset.backend` for tests and debugging.
 * three only releases WebGL contexts for canvases it created, so we release ours explicitly.
 */
export async function createRenderer(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>): Promise<GL> {
  const hasWebGPU = 'gpu' in navigator;
  const renderer = new WebGPURenderer({ canvas, antialias: tier === 'high', alpha: true, forceWebGL: !hasWebGPU || tier === 'medium' });
  const glContext = () => {
    const b = renderer.backend as { isWebGPUBackend?: boolean; gl?: WebGL2RenderingContext };
    return b.isWebGPUBackend ? null : b.gl ?? null;
  };
  const release = () => {
    const ctx = glContext();
    renderer.setAnimationLoop(null);
    Promise.resolve(renderer.dispose()).catch(() => {}).finally(() => loseContext(ctx));
  };

  try {
    await renderer.init();
  } catch (err) {
    release();
    throw err;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier === 'high' ? 2 : 1.25));
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  canvas.dataset.backend = backend;
  return {
    renderer,
    backend,
    dispose() {
      release();
      delete canvas.dataset.backend;
    },
  };
}
