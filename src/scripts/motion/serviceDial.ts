import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Services dial. On wider screens the services list turns into a pinned panel:
 *  - the panel grows from a rounded card to almost full screen as it scrolls in,
 *  - a clock-like dial of ticks gets a lime arc that fills as you scroll, one long tick per service,
 *  - the service in the middle swaps (old one lifts away blurred, new one rises in),
 *  - its deliverables sit as a note in the corner.
 * Small screens keep the list with the skewed slide-in rows. Returns a cleanup.
 */
export function initServiceDial(root: ParentNode = document): () => void {
  const sec = root.querySelector<HTMLElement>('.svc-sec');
  if (!sec) return () => {};
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    const stage = sec.querySelector<HTMLElement>('.svc-stage')!;
    const panel = sec.querySelector<HTMLElement>('.svc-panel')!;
    const dial = sec.querySelector<HTMLElement>('.svc-dial')!;
    const arc = sec.querySelector<SVGCircleElement>('.svc-dial__arc')!;
    const head = sec.querySelector<SVGGElement>('.svc-dial__head')!;
    const majors = [...sec.querySelectorAll<SVGLineElement>('.svc-dial__tick.is-major')];
    const items = [...sec.querySelectorAll<HTMLElement>('.svc__item')];
    const n = items.length;
    const parts = (el: HTMLElement) => el.querySelectorAll<HTMLElement>('.num, .svc__name, .svc__text, .svc__go');
    const notes = (el: HTMLElement) => el.querySelectorAll<HTMLElement>('.svc__tags li');

    sec.classList.add('is-dial');
    panel.classList.add('tone-ink');

    let current = -1;
    const show = (i: number, instant = false) => {
      if (i === current) return;
      const prev = items[current];
      const dir = i > current ? 1 : -1;
      current = i;
      majors.forEach((t, k) => t.classList.toggle('is-on', k <= i));
      items.forEach((el) => el.classList.toggle('is-active', el === items[i]));
      const next = items[i];
      if (instant) {
        items.forEach((el) => gsap.set(el, { opacity: el === next ? 1 : 0 }));
        return;
      }
      if (prev) {
        gsap.to(parts(prev), { y: -50 * dir, opacity: 0, filter: 'blur(8px)', duration: 0.5, ease: 'power2.in', stagger: 0.03, overwrite: true });
        gsap.to(notes(prev), { opacity: 0, x: 12, duration: 0.3, overwrite: true });
        gsap.to(prev, { opacity: 0, duration: 0.01, delay: 0.5, overwrite: true });
      }
      gsap.set(next, { opacity: 1, overwrite: true });
      gsap.fromTo(parts(next), { y: 60 * dir, opacity: 0, filter: 'blur(8px)' },
        { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1, ease: 'expo.out', stagger: 0.06, delay: 0.25, overwrite: true });
      gsap.fromTo(notes(next), { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07, delay: 0.45, overwrite: true });
    };
    show(0, true);

    // 1. The card grows to fill the screen as the section scrolls up into place.
    gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top bottom', end: 'top top', scrub: 0.6, refreshPriority: 4 } })
      .fromTo(panel, { clipPath: 'inset(16% 26% 16% 26% round 28px)' }, { clipPath: 'inset(10px 10px 10px 10px round 24px)', ease: 'power2.inOut' }, 0)
      .fromTo(dial, { scale: 0.62, rotate: -60 }, { scale: 1, rotate: 0, ease: 'power2.out' }, 0);

    // 2. Pinned: the arc fills and the services step through.
    const setArc = gsap.quickSetter(arc, 'strokeDashoffset');
    const progressTo = (p: number) => {
      // The head travels from a service's tick to the next one while that service is on screen.
      const frac = Math.max(0.004, p);
      setArc(1 - frac);
      head.setAttribute('transform', `rotate(${(frac * 360).toFixed(2)} 500 500)`);
      show(Math.min(n - 1, Math.floor(p * n)));
    };
    progressTo(0);
    const st = ScrollTrigger.create({
      trigger: stage, start: 'top top', end: () => `+=${innerHeight * 0.5 * n}`,
      pin: true, scrub: true, anticipatePin: 1,
      // Sections further down set up their own triggers too; this pin must be measured first so they sit below its extra height.
      refreshPriority: 3,
      onUpdate: (self) => progressTo(self.progress),
    });

    // Keyboard: tabbing to a service scrolls the page to its step, so it is the one on screen.
    const onFocus = (e: FocusEvent) => {
      const i = items.findIndex((el) => el.contains(e.target as Node));
      if (i < 0) return;
      const p = (i + 0.5) / n;
      window.scrollTo({ top: st.start + p * (st.end - st.start), behavior: 'instant' as ScrollBehavior });
      progressTo(p);
    };
    sec.addEventListener('focusin', onFocus);

    return () => {
      sec.removeEventListener('focusin', onFocus);
      sec.classList.remove('is-dial');
      panel.classList.remove('tone-ink');
      majors.forEach((t) => t.classList.remove('is-on'));
      items.forEach((el) => el.classList.remove('is-active'));
      gsap.set([...items, ...items.flatMap((el) => [...parts(el), ...notes(el)]), panel, dial, arc], { clearProps: 'all' });
      head.removeAttribute('transform');
    };
  });

  mm.add('(max-width: 760px)', () => {
    // Small screens: service rows slide in from the right with a slight skew that straightens as they land.
    sec.querySelectorAll<HTMLElement>('.svc__item').forEach((el) => {
      gsap.from(el, { xPercent: 8, skewX: -8, autoAlpha: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
    });
  });

  return () => mm.revert();
}
