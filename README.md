# Arcstead Studio — website

Static Astro site with three.js/WebGPU scenes and GSAP motion.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server at http://localhost:4321 |
| `npm run build` | Production build into `dist/` |
| `npm run check` | Type check |
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | Browser tests (Playwright, uses installed Chrome) |

## Deploy

- **GitHub Pages:** push to `main`; `.github/workflows/deploy.yml` builds with the repo sub-path and publishes. Set repo variable `FORM_ENDPOINT` (e.g. a Formspree URL) for the contact form.
- **Hostinger:** `npm run build`, then upload the contents of `dist/` to `public_html`. Set `PUBLIC_FORM_ENDPOINT=/send.php` before building.

## Adding a project

Add a Markdown file to `src/content/work/` with images in `src/assets/work/<slug>/`.

## Colour themes

All colours are CSS variables in `src/styles/tokens.css`: the light theme (warm paper) is `:root`, the dark theme (soft graphite) is `:root[data-theme='dark']`. The sun/moon button in the nav switches between them; a first visit follows the visitor's system setting and the choice is saved in `localStorage` (`av-theme`). Components only use the semantic tokens (`--c-bg`, `--c-ink`, `--c-text`, `--c-accent`, `--c-accent-ink`, …), so a rebrand means editing that one file, then re-running `node scripts/brand-assets.mjs` and `node scripts/hero-poster.mjs` for the image assets.
