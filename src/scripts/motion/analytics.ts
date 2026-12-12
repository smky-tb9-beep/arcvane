/**
 * Sends an event to whichever analytics the site has loaded: Plausible (`window.plausible`), Google
 * Analytics 4 (`window.gtag`), or Google Tag Manager (`window.dataLayer`). With none installed it does
 * nothing, so it is safe to call everywhere. In development it also logs to the console.
 */
type Props = Record<string, string | number>;
type W = Window & {
  plausible?: (event: string, opts?: { props?: Props }) => void;
  gtag?: (cmd: 'event', event: string, props?: Props) => void;
  dataLayer?: Record<string, unknown>[];
};

export function track(event: string, props: Props = {}): void {
  const w = window as W;
  try {
    if (typeof w.plausible === 'function') w.plausible(event, { props });
    if (typeof w.gtag === 'function') w.gtag('event', event, props);
    else if (Array.isArray(w.dataLayer)) w.dataLayer.push({ event, ...props });
  } catch { /* analytics must never break the page */ }
  if (import.meta.env.DEV) console.debug('[track]', event, props);
}
