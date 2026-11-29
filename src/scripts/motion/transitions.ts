/**
 * Island lifecycle for Astro's ClientRouter: `mount` runs on every page load (first load and
 * after each client-side navigation); the cleanup it returns runs before the next page swap.
 */
export type Cleanup = () => void;
export type Mount = () => Cleanup | void;

export function onPage(mount: Mount): void {
  let cleanup: Cleanup | void;
  document.addEventListener('astro:page-load', () => {
    cleanup?.();
    cleanup = mount();
  });
  document.addEventListener('astro:before-swap', () => {
    cleanup?.();
    cleanup = undefined;
  });
}
