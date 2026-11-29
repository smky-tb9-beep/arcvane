import type Lenis from 'lenis';

/** Full-screen menu overlay: toggle button, Escape to close, focus trap, focus returns to the toggle. */
export function initMenu(lenis: Lenis | null): () => void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const dialog = document.querySelector<HTMLElement>('[data-menu]');
  if (!toggle || !dialog) return () => {};

  const focusables = () => [...dialog.querySelectorAll<HTMLElement>('a, button')];
  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    dialog.hidden = !open;
    document.documentElement.classList.toggle('menu-open', open);
    if (open) { lenis?.stop(); focusables()[0]?.focus(); }
    else { lenis?.start(); toggle.focus(); }
  };

  const onToggle = () => setOpen(dialog.hasAttribute('hidden'));
  const onKey = (e: KeyboardEvent) => {
    if (dialog.hasAttribute('hidden')) return;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return; }
    if (e.key === 'Tab') {
      const f = [toggle, ...focusables()];
      const i = f.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
      e.preventDefault();
      f[next].focus();
    }
  };

  toggle.addEventListener('click', onToggle);
  document.addEventListener('keydown', onKey);
  return () => {
    toggle.removeEventListener('click', onToggle);
    document.removeEventListener('keydown', onKey);
    document.documentElement.classList.remove('menu-open');
  };
}
