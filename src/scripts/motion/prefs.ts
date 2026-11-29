export type Prefs = { reducedMotion: boolean; touch: boolean; smoothScroll: boolean };

export function computePrefs(input: { reducedMotion: boolean; touch: boolean }): Prefs {
  return { ...input, smoothScroll: !input.reducedMotion && !input.touch };
}

export function getPrefs(): Prefs {
  return computePrefs({
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    touch: matchMedia('(hover: none)').matches,
  });
}
