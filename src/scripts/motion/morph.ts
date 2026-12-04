import { getPrefs } from './prefs';

/*
 * Shared-element page transition: the work card you click grows into the cover image of its case
 * study (and the cover shrinks back into its card when you return to All Work). Built on Astro's
 * view transitions: the clicked image and its counterpart on the new page get the same
 * view-transition-name, and `vt-morph` on <html> swaps the usual wipe for a soft cross-fade.
 */

const NAME = 'work-cover';
const MEDIA = '.card__media, .tile__screen, .shot__img';
const root = document.documentElement;
const slugOf = (href: string) => /\/work\/([^/?#]+)\/?$/.exec(new URL(href, location.href).pathname)?.[1];

let pending: { slug: string; dir: 'in' | 'out' } | null = null;
const named: HTMLElement[] = [];
const tag = (el: Element | null | undefined) => {
  if (!(el instanceof HTMLElement)) return false;
  el.style.viewTransitionName = NAME;
  named.push(el);
  return true;
};
const clear = () => {
  named.splice(0).forEach((el) => { el.style.viewTransitionName = ''; });
  root.classList.remove('vt-morph');
};

document.addEventListener('astro:before-preparation', (e) => {
  clear();
  pending = null;
  if (getPrefs().reducedMotion || !('startViewTransition' in document)) return;
  const ev = e as Event & { sourceElement?: Element; to: URL };
  const link = ev.sourceElement?.closest<HTMLAnchorElement>('a[href]');
  const target = slugOf(ev.to.href);
  if (target && link) {
    // Into a case study, from a card that shows its image (not the text-only "Next project" link).
    if (tag(link.querySelector(MEDIA))) { pending = { slug: target, dir: 'in' }; root.classList.add('vt-morph'); }
    return;
  }
  // Out of a case study: its cover goes back into the card, if the next page has one.
  const here = slugOf(location.href);
  if (here && tag(document.querySelector('.cs__cover'))) { pending = { slug: here, dir: 'out' }; root.classList.add('vt-morph'); }
});

document.addEventListener('astro:before-swap', (e) => {
  if (!pending) return;
  const ev = e as Event & { newDocument: Document; viewTransition?: ViewTransition };
  const doc = ev.newDocument;
  const counterpart = pending.dir === 'in'
    ? doc.querySelector<HTMLElement>('.cs__cover')
    : doc.querySelector<HTMLElement>(`[data-work-card="${pending.slug}"] .card__media`);
  if (!counterpart) { clear(); pending = null; return; }
  counterpart.style.viewTransitionName = NAME;
  counterpart.removeAttribute('data-reveal'); // it arrives in place; no fade-in on top of the morph
  doc.documentElement.classList.add('vt-morph');
  const done = () => {
    root.classList.remove('vt-morph');
    document.querySelectorAll<HTMLElement>(MEDIA + ', .cs__cover').forEach((el) => { el.style.viewTransitionName = ''; });
  };
  if (ev.viewTransition) ev.viewTransition.finished.finally(done); else setTimeout(done, 1200);
  pending = null;
});
