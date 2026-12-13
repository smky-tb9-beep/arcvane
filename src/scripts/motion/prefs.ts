export type Prefs = { reducedMotion: boolean; touch: boolean; smoothScroll: boolean };

export function computePrefs(input: { reducedMotion: boolean; touch: boolean }): Prefs {
  return { ...input, smoothScroll: !input.reducedMotion && !input.touch };
}

/** Touch-first device (phone or tablet): no hover, a finger for a pointer. */
export const isTouch = (): boolean => matchMedia('(hover: none), (pointer: coarse)').matches;
/** Phones and small tablets in portrait: the compact layouts. */
export const isSmall = (): boolean => matchMedia('(max-width: 760px)').matches;

export function getPrefs(): Prefs {
  return computePrefs({
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    touch: matchMedia('(hover: none)').matches,
  });
}
