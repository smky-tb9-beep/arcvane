import { describe, expect, it } from 'vitest';
import { computePrefs } from '../../src/scripts/motion/prefs';

describe('computePrefs', () => {
  it('enables smooth scroll on a desktop with motion allowed', () => {
    expect(computePrefs({ reducedMotion: false, touch: false })).toEqual({ reducedMotion: false, touch: false, smoothScroll: true });
  });

  it('disables smooth scroll when reduced motion is requested', () => {
    expect(computePrefs({ reducedMotion: true, touch: false }).smoothScroll).toBe(false);
  });

  it('disables smooth scroll on touch devices', () => {
    expect(computePrefs({ reducedMotion: false, touch: true }).smoothScroll).toBe(false);
  });
});
