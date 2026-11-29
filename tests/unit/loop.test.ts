import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLoop } from '../../src/scripts/gl/loop';

// Minimal fakes for the browser APIs the loop depends on.
let ioCallback: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
let disconnected = false;
let rafQueue: FrameRequestCallback[] = [];
const doc = new EventTarget() as EventTarget & { visibilityState: string };

beforeEach(() => {
  ioCallback = null; disconnected = false; rafQueue = [];
  doc.visibilityState = 'visible';
  vi.stubGlobal('document', doc);
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: typeof ioCallback) { ioCallback = cb; }
    observe() {}
    disconnect() { disconnected = true; }
  });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { rafQueue.push(cb); return rafQueue.length; });
  vi.stubGlobal('cancelAnimationFrame', () => { rafQueue = []; });
});
afterEach(() => vi.unstubAllGlobals());

const flush = (t: number) => { const q = rafQueue; rafQueue = []; q.forEach((cb) => cb(t)); };

describe('createLoop', () => {
  it('does not tick while the target is off-screen', () => {
    const tick = vi.fn();
    createLoop({} as Element, tick).start();
    ioCallback!([{ isIntersecting: false }]);
    flush(16);
    expect(tick).not.toHaveBeenCalled();
  });

  it('ticks once the target intersects the viewport', () => {
    const tick = vi.fn();
    createLoop({} as Element, tick).start();
    ioCallback!([{ isIntersecting: true }]);
    flush(16); flush(32);
    expect(tick).toHaveBeenCalled();
  });

  it('stops ticking when the tab is hidden', () => {
    const tick = vi.fn();
    createLoop({} as Element, tick).start();
    ioCallback!([{ isIntersecting: true }]);
    flush(16);
    tick.mockClear();
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    flush(32); flush(48);
    expect(tick).not.toHaveBeenCalled();
  });

  it('disconnects the observer on dispose', () => {
    const loop = createLoop({} as Element, vi.fn());
    loop.start();
    loop.dispose();
    expect(disconnected).toBe(true);
  });
});
