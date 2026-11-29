export type Tier = 'high' | 'medium' | 'static';
export type Caps = { webgpu: boolean; webgl2: boolean; deviceMemory?: number; minScreen: number; reducedMotion: boolean };

/** Pick a rendering tier. Unknown deviceMemory (Safari/Firefox) is treated as mid-range (4 GB). */
export function pickTier(c: Caps): Tier {
  const mem = c.deviceMemory ?? 4;
  if (c.reducedMotion || (!c.webgpu && !c.webgl2) || mem <= 2) return 'static';
  if (c.webgpu && mem >= 4 && c.minScreen >= 600) return 'high';
  return 'medium';
}

export async function detectCaps(): Promise<Caps> {
  let webgpu = false;
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    webgpu = !!(gpu && (await gpu.requestAdapter()));
  } catch { webgpu = false; }
  let webgl2 = false;
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    webgl2 = !!probe;
    probe?.getExtension('WEBGL_lose_context')?.loseContext(); // free the probe context immediately
  } catch { webgl2 = false; }
  return {
    webgpu,
    webgl2,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    minScreen: Math.min(screen.width, screen.height),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

let cached: Promise<Tier> | null = null;
/** Tier for this session, detected once and shared by every scene on every page. */
export const getTier = (): Promise<Tier> => (cached ??= detectCaps().then(pickTier));
