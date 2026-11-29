export type Loop = { start(): void; stop(): void; dispose(): void };

/**
 * requestAnimationFrame loop that only runs while `target` is on-screen and the tab is visible.
 * `tick(dt, t)` receives seconds since the last frame (capped at 0.1) and total elapsed seconds.
 */
export function createLoop(target: Element, tick: (dt: number, t: number) => void): Loop {
  let wanted = false;
  let onScreen = false;
  let raf = 0;
  let last = -1;
  let elapsed = 0;

  const frame = (now: number) => {
    raf = 0;
    if (!shouldRun()) return;
    const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    elapsed += dt;
    tick(dt, elapsed);
    raf = requestAnimationFrame(frame);
  };
  const shouldRun = () => wanted && onScreen && document.visibilityState === 'visible';
  const sync = () => {
    if (shouldRun() && !raf) { last = -1; raf = requestAnimationFrame(frame); }
    else if (!shouldRun() && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    sync();
  });
  io.observe(target);
  document.addEventListener('visibilitychange', sync);

  return {
    start() { wanted = true; sync(); },
    stop() { wanted = false; sync(); },
    dispose() {
      wanted = false;
      sync();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    },
  };
}
