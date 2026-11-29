# ARCVANE Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the ARCVANE agency showcase site: a static, Awwwards-grade Astro site with WebGPU/three.js scenes, GSAP motion, a portfolio from a content collection, and a "Start a project" form.

**Architecture:** Astro static pages carry all real content as HTML. Small TypeScript "islands" add 3D (one shared `three/webgpu` renderer per page, WebGL2 fallback, quality tiers) and motion (GSAP, Lenis, Astro ClientRouter transitions). Portfolio projects are Markdown files in a schema-validated content collection.

**Tech Stack:** Astro (latest stable, ≥5) · TypeScript strict · three.js (latest stable, ≥r171, `three/webgpu` + TSL) · GSAP ≥3.13 (ScrollTrigger, SplitText, Flip) · Lenis · Vitest · Playwright · Lighthouse CLI.

**Spec:** `docs/superpowers/specs/2026-11-29-arcvane-site-design.md`

## Revision 2026-11-29 (spec §2a) — overrides conflicting lines below

- Tokens become `--c-black #000000 --c-white #FFFFFF --c-mist #CCCCCC --c-lime #9CFF33 --c-charcoal #262626`; fonts Inter (variable) + JetBrains Mono. Smoke test expects body background `rgb(0, 0, 0)`.
- Nav = floating centred pill bar; active item has a lime outline.
- Task 5 hero = giant `ARC*VANE` wordmark (`<h1>` text "ARCVANE" visually split by an asterisk; tagline "Engineered for attention." in an `<p>` below) + 3D tilted device slab (lime rim light, video texture of a showreel poster/loop, tilts to cursor, rises on scroll). `HeroScene.setMorph` stays for service-page accents (Task 9) via the liquid material.
- Task 6 home sections = intro/location line, numbered statements, metrics grid (lime numbers), services with sticky left title + lime numbered list, client voices (giant `CLIENT*VOICES` title), screenshot gallery (giant `IN*DETAIL` title; images from every work entry's `gallery`, each linking to its case study; replaces awards), CTA. Task 7 work strip becomes a device-mockup mosaic with depth parallax; service cards keep their 3D tilt but use the lime/black palette.
- Smoke test `<h1>` check becomes: contains "ARCVANE"; "Engineered for attention." visible on home.

## Global Constraints

- **No pricing anywhere** on the site (no prices, budget fields, or package tiers).
- Static output only; no server runtime. `dist/` must work on GitHub Pages under a sub-path and on Hostinger at domain root.
- Colours: Obsidian `#0A0A0B`, Bone `#EDEBE6`, Signal `#D4FF3A`, Graphite `#1A1A1D`, Ash `#8A8A8F`. Signal used only for CTAs, active/focus states, cursor.
- Fonts: Clash Display (headlines), General Sans (body), JetBrains Mono (labels), self-hosted WOFF2, `font-display: swap`.
- Tagline copy exactly: "Engineered for attention."
- All readable text is HTML, never drawn in canvas; every canvas has `aria-hidden="true"`.
- `prefers-reduced-motion: reduce` → no Lenis, no pinned scenes, static 3D tier.
- Lighthouse mobile: Performance ≥ 90; SEO, Accessibility, Best Practices = 100.
- Internal links and asset URLs always go through `withBase()` (Task 1); never hard-code a leading `/`.
- Commit after every task with the attribution line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **No GPU at all** (WebGL disabled / context creation throws) → poster image shows, every section's text and links still work, no uncaught errors. Test owned by Task 5.
2. **Repeated page transitions** (navigate 20× between Home and Work) → old renderers disposed, no "Too many active WebGL contexts" warning, memory stable. Test owned by Task 5.
3. **Sub-path deployment** (`/arcvane-website/`) → every nav link, image, font and form action resolves; no 404s. Test owned by Task 1 (base-path e2e project).
4. **Form failures** (network error, double-click submit) → one request only, error message with mailto link, all typed input kept. Test owned by Task 10.
5. **Touch phones** (390px, no hover) → cursor hidden, horizontal work strip scrolls by vertical swipe, service cards open on tap. Test owned by Task 7.

---

## File map

```
astro.config.mjs            site/base from env, sitemap integration
playwright.config.ts        projects: desktop-1440, mobile-390, base-path
src/lib/url.ts              withBase()
src/lib/seo.ts              buildMeta(), jsonLd helpers
src/lib/form.ts             validateStep(), submitEnquiry()
src/styles/{tokens,base,typography}.css
src/layouts/Base.astro      <head> (Seo), Nav, Cursor, ClientRouter, Footer
src/components/             Seo, Nav, MenuOverlay, Footer, Preloader, Hero, Marquee,
                            ServiceCards, WorkStrip, Process, Stats, CtaFooter,
                            WorkGrid, CaseStudy, ContactForm, Logo
src/scripts/gl/             quality.ts, renderer.ts, loop.ts, hero.ts, liquidMaterial.ts,
                            cards.ts, distortion.ts
src/scripts/motion/         lenis.ts, reveals.ts, cursor.ts, transitions.ts, prefs.ts
src/content.config.ts       work collection schema
src/content/work/*.md       projects (+ images in src/assets/work/<slug>/)
src/data/services.ts        the 4 services (slug, name, summary, deliverables, faq)
src/pages/                  index, work/index, work/[slug], services/[slug], studio,
                            contact, privacy, cookies, 404
public/                     fonts/, favicon set, og/, send.php, robots.txt
tests/unit/*.test.ts        Vitest
tests/e2e/*.spec.ts         Playwright
.github/workflows/deploy.yml
```

---

### Task 1: Scaffold, tokens, base layout, deploy pipeline

**Files:** Create `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/lib/url.ts`, `src/styles/*.css`, `src/layouts/Base.astro`, `src/pages/index.astro` (placeholder hero text), `public/fonts/*`, `playwright.config.ts`, `vitest.config.ts`, `.github/workflows/deploy.yml`, `.gitignore`, `README.md`. Test: `tests/unit/url.test.ts`, `tests/e2e/smoke.spec.ts`.

**Interfaces — Produces:**
- `withBase(path: string): string` — joins `import.meta.env.BASE_URL` and `path` with exactly one `/`; leaves `http(s):`, `mailto:`, `#` untouched.
- `Base.astro` props: `{ title: string; description: string; image?: string; noindex?: boolean }`, default slot = page content.
- CSS custom properties: `--c-obsidian --c-bone --c-signal --c-graphite --c-ash --f-display --f-body --f-mono --ease-out-expo`.
- npm scripts: `dev`, `build`, `preview`, `check` (astro check), `test` (vitest run), `e2e` (playwright test), `lh` (Task 11).

- [ ] **Step 1:** `npm create astro@latest` (minimal, TS strict) into the repo; add `vitest`, `@playwright/test`, `@astrojs/sitemap`.
- [ ] **Step 2: Failing unit test** `url.test.ts`: with BASE_URL `/arcvane-website/`, `withBase('/work')` → `/arcvane-website/work`; `withBase('work')` → `/arcvane-website/work`; with BASE_URL `/`, `withBase('/work')` → `/work`; `withBase('mailto:a@b.c')` unchanged; `withBase('#top')` unchanged. Run `npm test` → FAIL.
- [ ] **Step 3:** Implement `withBase`. `astro.config.mjs`: `site = process.env.SITE ?? 'https://arcvane.com'`, `base = process.env.BASE_PATH ?? '/'`, `trailingSlash: 'ignore'`. Run → PASS.
- [ ] **Step 4:** Tokens/base/typography CSS (Global Constraints values; fluid type with `clamp()`); self-host the three font families (Fontshare + JetBrains Mono), `preload` the two display/body weights used above the fold.
- [ ] **Step 5: e2e** `smoke.spec.ts`: home returns 200, `<h1>` contains "Engineered for attention.", body background is `rgb(10, 10, 11)`, zero console errors. Playwright projects `desktop-1440`, `mobile-390`, and `base-path` (builds with `BASE_PATH=/arcvane-website/`, previews, and asserts every `<a href>` and `<link href>` on the page starts with `/arcvane-website/` or is external, and every same-origin request returns < 400). Run `npm run e2e` → PASS.
- [ ] **Step 6:** `deploy.yml` (as in the Real Estate project: Node 20, `npm ci`, build with `SITE=https://<user>.github.io` and `BASE_PATH=/<repo>/` from `github.repository`, and `PUBLIC_FORM_ENDPOINT` from repo variable `vars.FORM_ENDPOINT`, upload-pages-artifact, deploy-pages). Run `npm ci --dry-run` locally to confirm lockfile is in sync.
- [ ] **Step 7:** `npm run check && npm run build` clean. Commit `feat: scaffold Astro site with tokens, layout and deploy`.

### Task 2: Brand assets and SEO head

**Files:** Create `src/components/Logo.astro`, `public/logo-{mark,wordmark,full}.svg`, favicon set (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`), `public/og/default.png` (1200×630), `src/lib/seo.ts`, `src/components/Seo.astro`, `public/robots.txt`. Test: `tests/unit/seo.test.ts`, `tests/e2e/seo.spec.ts`.

**Interfaces — Produces:**
- `Logo.astro` props `{ variant: 'mark' | 'wordmark' | 'full'; animate?: boolean }` — inline SVG; mark is one `<path>` with `pathLength="1"` so Preloader can line-draw it via `stroke-dashoffset`.
- `buildMeta(input: { title: string; description: string; path: string; image?: string; noindex?: boolean }): { title: string; canonical: string; og: Record<string,string> }` — title format `"<title> — ARCVANE"`, except home which is `"ARCVANE — Engineered for attention."`.
- `orgJsonLd(): object` (Organization + ProfessionalService), `workJsonLd(entry): object` (CreativeWork).

- [ ] **Step 1: Failing tests** `seo.test.ts`: title format for home and `/work`; canonical is absolute and includes base; og image defaults to `/og/default.png` absolute; `noindex` adds `robots: noindex`. → FAIL.
- [ ] **Step 2:** Implement `seo.ts`; `Seo.astro` renders title, description, canonical, OG/Twitter tags, JSON-LD script; wire into `Base.astro`. → PASS.
- [ ] **Step 3:** Design the monogram (arc + vane, single continuous stroke, legible at 16px) and wordmark; export SVGs, favicons, OG image (wordmark + tagline on Obsidian, Signal underline).
- [ ] **Step 4: e2e** `seo.spec.ts`: home has exactly one `<h1>`, one canonical, `og:image` URL returns 200, `sitemap-index.xml` and `robots.txt` return 200. → PASS. Commit `feat: brand assets and SEO head`.

### Task 3: Motion core (prefs, Lenis, reveals, cursor, transitions)

**Files:** Create `src/scripts/motion/{prefs,lenis,reveals,cursor,transitions}.ts`, `src/components/{Nav,MenuOverlay,Footer}.astro`; modify `Base.astro`. Test: `tests/unit/prefs.test.ts`, `tests/e2e/motion.spec.ts`.

**Interfaces — Produces:**
- `getPrefs(): { reducedMotion: boolean; touch: boolean; smoothScroll: boolean }` — `smoothScroll = !reducedMotion && !touch`; `touch` = `matchMedia('(hover: none)')`.
- `initLenis(): Lenis | null` (null when `!smoothScroll`), drives `ScrollTrigger.update`.
- `initReveals(root: ParentNode): () => void` — SplitText line/word reveals for `[data-reveal]`; returns cleanup.
- `initCursor(): () => void` — no-op when `touch`; magnetic on `[data-magnetic]`, label from `[data-cursor="<text>"]`.
- Lifecycle contract for every island: `mount(root): () => void`, called on `astro:page-load`, cleanup called on `astro:before-swap`. `transitions.ts` exports `onPage(mount)` implementing this.

- [ ] **Step 1: Failing test** `prefs.test.ts` table: (reduced=false,touch=false)→smooth true; (true,false)→false; (false,true)→false. → FAIL. Implement → PASS.
- [ ] **Step 2:** Implement Lenis, reveals, cursor, `onPage`, Astro `<ClientRouter />` with a Signal-edge wipe transition; Nav (logo, Work, Services, Studio, "Start a project" CTA) and full-screen MenuOverlay (keyboard: Esc closes, focus trapped, focus returns to toggle).
- [ ] **Step 3: e2e** `motion.spec.ts`: clicking Nav "Work" changes URL without full reload (a `window.__marker` survives); menu opens with Enter, Esc closes and focus returns to toggle; on `mobile-390` (hasTouch) `.cursor` is not visible; with `reducedMotion: 'reduce'` `html` lacks the `lenis` class. → PASS. Commit `feat: motion core, nav and page transitions`.

### Task 4: GL core (quality tiers, renderer, loop)

**Files:** Create `src/scripts/gl/{quality,renderer,loop}.ts`. Test: `tests/unit/quality.test.ts`, `tests/unit/loop.test.ts`.

**Interfaces — Produces:**
- `type Tier = 'high' | 'medium' | 'static'`
- `pickTier(c: { webgpu: boolean; webgl2: boolean; deviceMemory?: number; minScreen: number; reducedMotion: boolean }): Tier`
- `detectCaps(): Promise<Parameters<typeof pickTier>[0]>`
- `createRenderer(canvas: HTMLCanvasElement, tier: Exclude<Tier,'static'>): Promise<{ renderer: WebGPURenderer; backend: 'webgpu' | 'webgl2'; dispose(): void }>` — `three/webgpu` `WebGPURenderer` (`forceWebGL` when no WebGPU); DPR cap 2 (high) / 1.25 (medium); sets `canvas.dataset.backend`.
- `createLoop(target: Element, tick: (dt: number, t: number) => void): { start(): void; stop(): void; dispose(): void }` — runs only while `target` intersects the viewport and `document.visibilityState === 'visible'`.

- [ ] **Step 1: Failing test** `quality.test.ts` table: reducedMotion → static; no webgl2 and no webgpu → static; webgpu + memory 8 + minScreen 800 → high; webgl2 only + memory 8 → medium; memory ≤ 2 → static; minScreen < 400 and memory ≤ 4 → medium. → FAIL. Implement → PASS.
- [ ] **Step 2: Failing test** `loop.test.ts` (fake IntersectionObserver + rAF): tick not called while not intersecting; called after intersecting; stops on `visibilitychange` to hidden; `dispose()` disconnects observer. → FAIL. Implement → PASS.
- [ ] **Step 3:** Implement `createRenderer`/`detectCaps`. Commit `feat: GL core with quality tiers and visibility-aware loop`.

### Task 5: Hero liquid-metal scene + preloader

**Files:** Create `src/scripts/gl/{liquidMaterial,hero}.ts`, `src/components/{Hero,Preloader}.astro`, `public/og/hero-poster.avif` (+ `.jpg`); modify `src/pages/index.astro`. Test: `tests/e2e/hero.spec.ts`.

**Interfaces:**
- Consumes: Task 4 `detectCaps`, `pickTier`, `createRenderer`, `createLoop`; Task 3 `onPage`, `getPrefs`.
- Produces: `mountHero(root: HTMLElement): () => void`; `HeroScene.setMorph(p: number)` where p∈[0,3] blends shapes 0 AI (neural knot), 1 Web (stacked panes), 2 SEO (rising spire), 3 Social (orbiting rings); `HeroScene.setPointer(x: number, y: number)` in NDC.
- Preloader: plays once per session (`sessionStorage['av-loaded']`), logo line-draw + mono counter 0→100 tied to font + hero-ready promises, max 2.4 s, then reveals hero headline.

- [ ] **Step 1:** `liquidMaterial.ts` — TSL node material: iridescent thin-film fresnel on a chrome base, noise-displaced vertices, uniform `uMorph`; shapes as morph targets on one 128-seg base geometry (64 on medium). Same source runs on both backends.
- [ ] **Step 2:** `hero.ts` — ScrollTrigger maps hero section scroll progress → `setMorph(0..3)`; pointer lerp rotates the form toward the cursor; on `static` tier render `<picture>` poster instead and never import three (dynamic `import()` only for high/medium).
- [ ] **Step 3: e2e** `hero.spec.ts`:
  - default (Chromium) → `canvas[data-backend]` present, value `webgpu` or `webgl2`, no console errors.
  - `reducedMotion: 'reduce'` → poster `img` visible, no `canvas`, no request for a `three` chunk.
  - **Review Focus 1:** launch with `--disable-gpu --disable-webgl` → poster visible, `<h1>` and all nav links visible, zero page errors.
  - **Review Focus 2:** navigate Home↔Work 20× via nav clicks → no console message matching `/too many active webgl contexts/i`; `performance.memory.usedJSHeapSize` after < 1.5× after-first-load (Chromium only).
  - preloader shows on first visit, not after reload in same session.
- [ ] **Step 4:** Run e2e → PASS; record a 1440px screenshot and check it visually. Commit `feat: WebGPU liquid-metal hero and preloader`.

### Task 6: Content collection, services data, home sections

**Files:** Create `src/content.config.ts`, `src/content/work/smk-residence.md` (+ images), 3 placeholder projects marked `placeholder: true`, `src/data/services.ts`, `src/components/{Marquee,Process,Stats,CtaFooter}.astro`; modify `index.astro`. Test: `tests/unit/content.test.ts`, `tests/e2e/home.spec.ts`.

**Interfaces — Produces:**
- Work schema (zod): `{ title: string; client: string; services: ('ai'|'web'|'seo'|'social')[] (min 1); year: number; url?: string (url); cover: image(); gallery: image()[]; challenge: string; solution: string; metrics: { label: string; value: string }[] (max 3); featured: boolean = false; order: number; placeholder: boolean = false }`.
- `services: Service[]`, `type Service = { slug: 'ai'|'web'|'seo'|'social'; name: string; short: string; summary: string; deliverables: string[]; process: string[]; faq: { q: string; a: string }[] }`. Names: "AI & Automation", "Web Development", "SEO", "Social Media Marketing".
- `getFeaturedWork(): Promise<CollectionEntry<'work'>[]>` (featured, sorted by `order`).

- [ ] **Step 1: Failing test** `content.test.ts`: schema rejects empty `services`, unknown service slug, 4 metrics; accepts the SMK entry shape. → FAIL. Implement schema → PASS.
- [ ] **Step 2:** Write SMK Residence entry (services: web; live URL from the Real Estate repo deploy) and placeholders; `services.ts` copy (results-focused, no prices).
- [ ] **Step 3:** Marquee (CSS-only infinite, pauses on hover/reduced motion), Process (pinned 4-step: Discover · Design · Build · Grow; unpinned stacked list under reduced motion), Stats (count-up on enter), CtaFooter (giant wordmark, "Start a project" → `/contact`).
- [ ] **Step 4: e2e** `home.spec.ts`: sections in order (hero, marquee, services, work, process, stats, cta); page text contains no `£`, `$`, `Rs`, `PKR`, `price` (case-insensitive) — the no-pricing guard; every "Start a project" link resolves to contact. → PASS. Commit `feat: content collection and home sections`.

### Task 7: 3D service cards + work strip with image distortion

**Files:** Create `src/scripts/gl/{cards,distortion}.ts`, `src/components/{ServiceCards,WorkStrip}.astro`. Test: `tests/e2e/interactive.spec.ts`.

**Interfaces:**
- Consumes: `services`, `getFeaturedWork()`, GL core, `onPage`.
- Produces: `mountDistortion(images: HTMLImageElement[], opts?: { strength?: number }): () => void` — one shared overlay canvas; hover/touch-move drives a ripple displacement; image elements stay in DOM (canvas is `aria-hidden`, pointer-events none). Reused by Task 8.
- ServiceCards: 4 cards (HTML content, CSS 3D tilt via pointer, shader-noise surface on high tier); hover (desktop) or tap (touch) expands a card to show deliverables; keyboard: Enter/Space toggles, `aria-expanded` reflects state.
- WorkStrip: desktop → pinned horizontal scroll via ScrollTrigger; touch or reduced motion → native horizontal scroll-snap row.

- [ ] **Step 1:** Implement cards, distortion, strip.
- [ ] **Step 2: e2e** `interactive.spec.ts`:
  - Card toggles with keyboard; `aria-expanded` flips.
  - **Review Focus 5** (mobile-390, hasTouch): tapping a card expands it; `.cursor` hidden; the work strip is reachable and its last card can be scrolled into view by swipe (`touchscreen` drag); no horizontal page overflow (`scrollWidth <= innerWidth`).
  - Desktop: scrolling past the strip moves cards horizontally (first card x decreases).
- [ ] **Step 3:** Run → PASS; screenshots at 1440/390 checked visually. Commit `feat: 3D service cards and work strip`.

### Task 8: Work index and case study pages

**Files:** Create `src/pages/work/index.astro`, `src/pages/work/[slug].astro`, `src/components/{WorkGrid,CaseStudy}.astro`. Test: `tests/e2e/work.spec.ts`.

**Interfaces:** Consumes work collection, `services`, `mountDistortion`, `workJsonLd`. Produces routes `/work` and `/work/<slug>`; filter state in `?service=<slug>`.

- [ ] **Step 1:** WorkGrid with filter chips (All + 4 services) using `Flip` for re-layout; filters work without JS as links to `?service=` with server-rendered `hidden` fallback via a tiny inline script. Placeholder projects show a "Concept" badge.
- [ ] **Step 2:** Case study: hero cover, meta row (client, services, year, live link), Challenge → Solution → Results metrics, gallery, full-bleed "Next project" link (by `order`, wraps to first).
- [ ] **Step 3: e2e** `work.spec.ts`: `?service=seo` shows only SEO projects; chip click updates URL and count; `/work/smk-residence` shows metrics and a "Next project" link to a valid page; case study has `CreativeWork` JSON-LD. → PASS. Commit `feat: work index and case studies`.

### Task 9: Service, studio, legal and 404 pages

**Files:** Create `src/pages/services/[slug].astro`, `src/pages/{studio,privacy,cookies,404}.astro`, cookie notice component. Test: `tests/e2e/pages.spec.ts`.

**Interfaces:** Consumes `services`, work collection (related projects = entries whose `services` include slug), `mountHero` variant via `HeroScene.setMorph(index)` fixed per service.

- [ ] **Step 1:** Service page: hero with the fixed-shape 3D accent, deliverables, process, related work (hidden if none), FAQ (`<details>`, FAQPage JSON-LD), CTA. Studio: story, principles, tools grid. Privacy/cookies: plain, `noindex` false. 404: lost-state form, links home and to work, `noindex`. Cookie notice: only if analytics enabled later; stores choice in `localStorage` (try/catch).
- [ ] **Step 2: e2e** `pages.spec.ts`: each of the 4 service URLs returns 200 with its name in `<h1>`; `/nope` returns the 404 page; no-pricing guard runs on every page in the sitemap. → PASS. Commit `feat: service, studio, legal and 404 pages`.

### Task 10: Start-a-project form

**Files:** Create `src/lib/form.ts`, `src/components/ContactForm.astro`, `src/pages/contact.astro`, `public/send.php`. Test: `tests/unit/form.test.ts`, `tests/e2e/contact.spec.ts`.

**Interfaces — Produces:**
- `type Enquiry = { services: string[]; description: string; timeline: 'asap' | '1-3m' | '3-6m' | 'flexible'; name: string; email: string; company?: string; country: string; website?: string /* honeypot */ }`
- `validateStep(step: 1|2|3|4, data: Partial<Enquiry>): Record<string, string>` — empty object = valid. Rules: step1 ≥1 service; step2 description 20–2000 chars; step3 timeline set; step4 name ≥2, email valid, country set.
- `submitEnquiry(data: Enquiry, endpoint: string): Promise<{ ok: true } | { ok: false; error: string }>` — silently returns `{ok:true}` without a request if honeypot filled; POSTs `FormData` with `Accept: application/json`.
- Endpoint: `import.meta.env.PUBLIC_FORM_ENDPOINT` (Formspree URL on Pages; `send.php` on Hostinger). `<form method="post" action={endpoint}>` so no-JS submits work.
- `send.php`: accepts POST only, rejects filled honeypot, validates email, `mail()` to `CONTACT_TO` constant at top of file, returns JSON `{ ok }`.

- [ ] **Step 1: Failing tests** `form.test.ts`: each step rule (valid and invalid cases, boundary 19/20 and 2000/2001 chars); honeypot → ok without `fetch` called; network rejection → `{ok:false}`. → FAIL. Implement → PASS.
- [ ] **Step 2:** Multi-step UI (service chips, progress bar, Back/Next, step validation messages linked via `aria-describedby`, focus moves to step heading), animated success state.
- [ ] **Step 3: e2e** `contact.spec.ts` (route-mock the endpoint):
  - happy path → success state visible.
  - **Review Focus 4:** endpoint aborts → error message containing a `mailto:` link, all fields still hold typed values; rapid double-click Submit → exactly one request.
  - no budget/price field exists in the form.
- [ ] **Step 4:** Run → PASS. Commit `feat: start-a-project form`.

### Task 11: Performance, accessibility and visual verification

**Files:** Create `lighthouserc.json` or `scripts/lighthouse.mjs`, `tests/e2e/a11y.spec.ts` (with `@axe-core/playwright`), `scripts/screenshots.mjs`. Modify anything that fails.

- [ ] **Step 1: e2e** `a11y.spec.ts`: axe finds 0 violations on home, work, a case study, a service page, contact.
- [ ] **Step 2:** `npm run lh` (Lighthouse mobile + desktop on home, /work, /work/smk-residence, /contact against `astro preview`) → Performance ≥ 90 mobile; SEO, A11y, Best Practices = 100. Fix regressions (image sizes/formats, font preload, deferring GL chunks).
- [ ] **Step 3:** `scripts/screenshots.mjs` captures every sitemap page at 1440 and 390; review each image; fix visual defects.
- [ ] **Step 4:** Full suite: `npm run check && npm test && npm run build && npm run e2e` all green. Commit `chore: performance, a11y and visual verification`.
- [ ] **Step 5:** Hand the owner the GitHub repo setup commands (create repo, push, Settings → Pages → GitHub Actions, set `PUBLIC_FORM_ENDPOINT` repo variable) and the Hostinger upload steps.
