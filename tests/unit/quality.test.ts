import { describe, expect, it } from 'vitest';
import { pickTier } from '../../src/scripts/gl/quality';

const base = { webgpu: true, webgl2: true, deviceMemory: 8, minScreen: 800, reducedMotion: false };

describe('pickTier', () => {
  it('returns static when reduced motion is requested', () => {
    expect(pickTier({ ...base, reducedMotion: true })).toBe('static');
  });
  it('returns static with no GPU API at all', () => {
    expect(pickTier({ ...base, webgpu: false, webgl2: false })).toBe('static');
  });
  it('returns high for WebGPU on a capable large-screen device', () => {
    expect(pickTier(base)).toBe('high');
  });
  it('returns medium for WebGL2-only devices', () => {
    expect(pickTier({ ...base, webgpu: false })).toBe('medium');
  });
  it('returns static on very low memory devices', () => {
    expect(pickTier({ ...base, deviceMemory: 2 })).toBe('static');
  });
  it('returns medium on small screens with modest memory', () => {
    expect(pickTier({ ...base, minScreen: 390, deviceMemory: 4 })).toBe('medium');
  });
  it('treats unknown device memory as mid-range, not low', () => {
    expect(pickTier({ ...base, deviceMemory: undefined })).toBe('high');
  });
});
