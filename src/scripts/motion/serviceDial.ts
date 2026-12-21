import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from './lenis';
import { isTouch } from './prefs';

gsap.registerPlugin(ScrollTrigger);

/**
 * Services dial. On wider screens the services list turns into a pinned panel:
 *  - the panel grows from a rounded card to almost full screen as it scrolls in,
 *  - a clock-like dial of ticks gets a lime arc that fills as you scroll, one long tick per service,
 *  - the service in the middle swaps (old one lifts away blurred, new one rises in),
 *  - its deliverables sit as a note in the corner.
 * Scrolling stops on each service: with smooth scrolling on (desktop mouse or trackpad), the section
 * catches the scroll as it pins and each wheel gesture or key press moves exactly one service, eased
 * into place. Past the last service (or before the first) the next gesture lets the page carry on.
 * Touch tablets: no catching and no snapping (both fought the finger's momentum). The services simply step
 * through as you swipe, over a shorter track, with lighter transitions (no blur filters).
 * Phones get the same dial, sized for a narrow screen. Reduced motion never gets here (plain list).
 * Returns a cleanup.
 */
export function initServiceDial(root: ParentNode = document): () => void {
  const sec = root.querySelector<HTMLElement>('.svc-sec');
  if (!sec) return () => {};
  const mm = gsap.matchMedia();

  mm.add('all', () => {
    const stage = sec.querySelector<HTMLElement>('.svc-stage')!;
    const panel = sec.querySelector<HTMLElement>('.svc-panel')!;
    const dial = sec.querySelector<HTMLElement>('.svc-dial')!;
    const arc = sec.querySelector<SVGCircleElement>('.svc-dial__arc')!;
    const head = sec.querySelector<SVGGElement>('.svc-dial__head')!;
    const majors = [...sec.querySelectorAll<SVGLineElement>('.svc-dial__tick.is-major')];
    const wheel = sec.querySelector<SVGGElement>('.svc-dial__wheel');
    const labels = [...sec.querySelectorAll<SVGTextElement>('.svc-dial__label')];
    const hits = [...sec.querySelectorAll<SVGRectElement>('.svc-dial__hit')];
    const items = [...sec.querySelectorAll<HTMLElement>('.svc__item')];
    const n = items.length;
    const parts = (el: HTMLElement) => el.querySelectorAll<HTMLElement>('.svc__icon, .num, .svc__name, .svc__text, .svc__go');
    const notes = (el: HTMLElement) => el.querySelectorAll<HTMLElement>('.svc__tags li');

    const touch = isTouch();
    const blur = (px: number) => (touch ? 'none' : `blur(${px}px)`);
    if (touch) {
      const next = sec.querySelector('.svc-hint__next'), last = sec.querySelector('.svc-hint__last');
      if (next) next.textContent = 'Swipe up for the next service';
      if (last) last.textContent = 'Swipe to continue';
    }
    sec.classList.add('is-dial');
    panel.classList.add('tone-ink');

    let current = -1;
    const show = (i: number, instant = false) => {
      if (i === current) return;
      const prev = items[current];
      const dir = i > current ? 1 : -1;
      current = i;
      majors.forEach((t, k) => t.classList.toggle('is-on', k <= i));
      labels.forEach((t, k) => {
        const near = Math.abs(k - i) === 1 || Math.abs(k - i) === n - 1;
        t.classList.toggle('is-on', k === i);
        t.classList.toggle('is-near', near);
        hits[k]?.classList.toggle('is-on', k === i);
        hits[k]?.classList.toggle('is-near', near);
      });
      items.forEach((el) => el.classList.toggle('is-active', el === items[i]));
      const next = items[i];
      if (instant) {
        items.forEach((el) => gsap.set(el, { opacity: el === next ? 1 : 0 }));
        return;
      }
      if (prev) {
        gsap.to(parts(prev), { y: -50 * dir, opacity: 0, filter: blur(8), duration: 0.35, ease: 'power2.in', stagger: 0.02, overwrite: true });
        gsap.to(notes(prev), { opacity: 0, x: 12, duration: 0.25, overwrite: true });
        gsap.to(prev, { opacity: 0, duration: 0.01, delay: 0.38, overwrite: true });
      }
      gsap.set(next, { opacity: 1, overwrite: true });
      gsap.fromTo(parts(next), { y: 60 * dir, opacity: 0, filter: blur(8) },
        { y: 0, opacity: 1, filter: blur(0), duration: touch ? 0.6 : 0.75, ease: 'expo.out', stagger: 0.045, delay: 0.15, overwrite: true });
      // The service's line drawing draws itself in.
      gsap.fromTo(next.querySelectorAll('.svc__icon path'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', delay: 0.2, overwrite: true });
      gsap.fromTo(notes(next), { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, delay: 0.3, overwrite: true });
    };
    show(0, true);

    // 1. The card grows to fill the screen as the section scrolls up into place.
    gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: 0.6, refreshPriority: 4 } })
      .fromTo(panel, { clipPath: 'inset(16% 26% 16% 26% round 28px)' }, { clipPath: 'inset(10px 10px 10px 10px round 24px)', ease: 'power2.inOut' }, 0)
      .fromTo(dial, { scale: 0.62, rotate: -60 }, { scale: 1, rotate: 0, ease: 'power2.out' }, 0);

    // 2. Pinned: the arc fills and the services step through. Step i sits at progress i / (n - 1),
    //    and the arc head rests on that service's long tick.
    const hint = sec.querySelector<HTMLElement>('.svc-hint');
    const setArc = gsap.quickSetter(arc, 'strokeDashoffset');
    const progressTo = (p: number) => {
      const frac = Math.max(0.004, (p * (n - 1)) / n);
      setArc(1 - frac);
      // The wheel turns with the scroll so the arc's end and the current service sit under the pointer at the top.
      if (wheel) gsap.to(wheel, { rotation: -frac * 360, svgOrigin: '500 500', duration: 0.6, ease: 'power3.out', overwrite: true });
      else head.setAttribute('transform', `rotate(${(frac * 360).toFixed(2)} 500 500)`);
      const i = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))));
      show(i);
      hint?.classList.toggle('is-last', i === n - 1);
    };
    progressTo(0);

    const lenis = getLenis();
    const st = ScrollTrigger.create({
      trigger: stage, start: 'top top', end: () => `+=${innerHeight * (touch ? 0.26 : 0.5) * n}`,
      pin: true, anticipatePin: 1,
      // Sections further down set up their own triggers too; this pin must be measured first so they sit below its extra height.
      refreshPriority: 3,
      onUpdate: (self) => progressTo(self.progress),
      onToggle: (self) => onToggle(self.isActive, self.direction),
    });
    // A pixel inside each end, so the first and last steps count as pinned.
    const stepY = (i: number) => Math.round(st.start + 1 + (i / (n - 1)) * (st.end - st.start - 2));
    const nearest = () => Math.round(st.progress * (n - 1));

    // ---- One service per gesture (smooth scrolling only) ----
    let locked = false, moving = false, at = 0;
    let lastInput = -1e9, lastWheel = -1e9, lastMag = 0, prevMag = 0;
    const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2); // quart in-out
    const glide = (i: number, duration: number) => {
      at = i;
      const y = stepY(i);
      if (Math.abs(lenis!.scroll - y) < 2) { moving = false; return; } // already there: no tween, so no onComplete
      moving = true;
      gsap.delayedCall(duration + 0.25, () => { moving = false; }); // safety net if the tween is interrupted
      lenis!.scrollTo(y, { force: true, lock: true, duration, easing: ease, onComplete: () => { moving = false; } });
    };
    const lock = (i: number) => {
      if (!lenis || locked) return;
      locked = true; lenis.stop(); glide(i, 0.5);
    };
    const release = (dir: number) => {
      if (!lenis) return;
      locked = false; moving = false; lenis.start();
      // Carry on to the next section (or back up past the start) instead of leaving the page stuck at the edge.
      lenis.scrollTo(dir > 0 ? st.end + innerHeight * 0.75 : st.start - innerHeight * 0.75, { duration: 1.2, lock: true });
    };
    const step = (dir: number) => {
      if (moving) return;
      const t = at + dir;
      if (t < 0 || t >= n) release(dir);
      else glide(t, 0.6);
    };
    function onToggle(active: boolean, dir: number) {
      if (!lenis) return;
      // Caught only when the user scrolled in themselves; jumps from links or the scrollbar pass straight through.
      if (active && performance.now() - lastInput < 1500) lock(dir > 0 ? 0 : n - 1);
      if (!active && locked && !moving) { locked = false; lenis.start(); }
    }

    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      lastInput = now;
      if (!lenis || e.ctrlKey) return; // ctrl + wheel is pinch-zoom
      if (!locked) {
        if (st.isActive) { e.preventDefault(); lock(nearest()); }
        return;
      }
      e.preventDefault();
      const mag = Math.abs(e.deltaY);
      if (mag < 2) return;
      // A new gesture is a wheel event after a pause, or a sharp rise while the last swipe's inertia was fading.
      // Everything else is the tail of the swipe that already moved a step, so it is ignored.
      const fresh = now - lastWheel > 180 || (prevMag >= lastMag && mag > Math.max(lastMag * 2, 20));
      lastWheel = now; prevMag = lastMag; lastMag = mag;
      if (fresh) step(Math.sign(e.deltaY));
    };
    const onKey = (e: KeyboardEvent) => {
      if (!locked) { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '].includes(e.key)) lastInput = performance.now(); return; }
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
      const k = e.key === ' ' ? (e.shiftKey ? 'PageUp' : 'PageDown') : e.key;
      const dir = k === 'ArrowDown' || k === 'PageDown' ? 1 : k === 'ArrowUp' || k === 'PageUp' ? -1 : 0;
      if (dir) { e.preventDefault(); if (!e.repeat || !moving) step(dir); return; }
      if (k === 'Home' || k === 'End') { locked = false; moving = false; lenis!.start(); }
    };
    if (lenis) {
      window.addEventListener('wheel', onWheel, { passive: false, capture: true });
      window.addEventListener('keydown', onKey);
    }

    // ---- Spokes: click a service's tick or name on the wheel to jump to it ----
    const labelEls = [...sec.querySelectorAll<SVGTextElement>('.svc-dial__label')];
    const hitOf = (e: Event) => (e.target as Element).closest?.('.svc-dial__hit') as SVGElement | null;
    const setHover = (i: number) => {
      majors.forEach((t, k) => t.classList.toggle('is-hover', k === i));
      labelEls.forEach((t, k) => t.classList.toggle('is-hover', k === i));
    };
    const onHitClick = (e: MouseEvent) => {
      const hit = hitOf(e);
      if (!hit) return;
      const i = Number(hit.dataset.step);
      if (lenis) {
        if (!locked) { locked = true; lenis.stop(); }
        moving = false;
        glide(i, Math.min(1.1, 0.45 + 0.08 * Math.abs(i - at)));
      } else window.scrollTo({ top: stepY(i), behavior: 'smooth' });
    };
    const onHitOver = (e: PointerEvent) => { const hit = hitOf(e); setHover(hit ? Number(hit.dataset.step) : -1); };
    const onHitOut = () => setHover(-1);
    dial.addEventListener('click', onHitClick);
    dial.addEventListener('pointerover', onHitOver);
    dial.addEventListener('pointerleave', onHitOut);

    // Keyboard: tabbing to a service scrolls the page to its step, so it is the one on screen.
    const onFocus = (e: FocusEvent) => {
      const i = items.findIndex((el) => el.contains(e.target as Node));
      if (i < 0) return;
      at = i;
      if (lenis) lenis.scrollTo(stepY(i), { immediate: true, force: true });
      else window.scrollTo({ top: stepY(i), behavior: 'instant' as ScrollBehavior });
      progressTo(i / (n - 1));
    };
    sec.addEventListener('focusin', onFocus);

    return () => {
      sec.removeEventListener('focusin', onFocus);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('keydown', onKey);
      dial.removeEventListener('click', onHitClick);
      dial.removeEventListener('pointerover', onHitOver);
      dial.removeEventListener('pointerleave', onHitOut);
      setHover(-1);
      if (locked) lenis?.start();
      hint?.classList.remove('is-last');
      sec.classList.remove('is-dial');
      panel.classList.remove('tone-ink');
      majors.forEach((t) => t.classList.remove('is-on'));
      labels.forEach((t) => t.classList.remove('is-on', 'is-near'));
      hits.forEach((t) => t.classList.remove('is-on', 'is-near'));
      if (wheel) gsap.set(wheel, { clearProps: 'transform' });
      items.forEach((el) => el.classList.remove('is-active'));
      gsap.set([...items, ...items.flatMap((el) => [...parts(el), ...notes(el), ...el.querySelectorAll<SVGPathElement>('.svc__icon path')]), panel, dial, arc], { clearProps: 'all' });
      head.removeAttribute('transform');
    };
  });

  return () => mm.revert();
}
