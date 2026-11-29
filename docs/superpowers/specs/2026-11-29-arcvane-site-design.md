# ARCVANE — Agency Website Design Spec

**Date:** 2026-11-29
**Status:** Awaiting review

## 1. Purpose

ARCVANE is the studio brand for a digital agency offering AI & automation, web development, SEO, social media marketing and related digital services, to both local (Pakistan/UK) and international clients.

The site is a **brand showcase and portfolio**, built to Awwwards standard. Its single job is to make visitors trust the studio's craft and **start a project enquiry**.

**Success criteria**
- First impression is "best-in-class studio" within 3 seconds (hero, preloader, motion).
- Every page funnels to the "Start a project" form.
- Lighthouse (mobile): Performance ≥ 90; SEO, Accessibility, Best Practices = 100.
- Works on every modern browser and mid-range phones (graceful fallback, never a blank screen).

**Hard rules**
- **No pricing anywhere on the site.** Pricing is handled privately in proposals.
- Static output only (no server, no database). Deploys to GitHub Pages now, Hostinger later.

## 2a. Revision 2026-11-29 — DesignCube-inspired direction (supersedes conflicting lines below)

The owner loves the feel of the free Framer template DesignCube (designcube.framer.ai). ARCVANE keeps its own name, copy, layout details and 3D, but adopts that template's *feel*. We do **not** copy its markup, assets, text or exact layouts.

- **Palette:** pure Black `#000000` background · White `#FFFFFF` headlines · Mist `#CCCCCC` body text · Lime `#9CFF33` accent (numbers, stats, active nav outline) · Charcoal `#262626` surfaces. Replaces Obsidian/Bone/Signal/Graphite/Ash.
- **Type:** one neo-grotesk family, Inter (variable, self-hosted): heavy uppercase display, regular/light body. JetBrains Mono stays for small labels. Replaces Clash Display/General Sans.
- **Signature devices:** giant full-width uppercase wordmark split by an asterisk (`ARC*VANE`, `SELECTED*WORK`, `CLIENT*VOICES`); floating pill nav centred at top with lime-outlined active item and a white "Start a project" pill; large section titles that stay sticky on the left while content scrolls on the right; lime numbered lists (01, 02…).
- **Hero:** giant `ARC*VANE` wordmark with a **3D tilted device card** rising over it on scroll (three.js/WebGPU: a dark glass slab with a lime rim light, showing a looping showreel of our work, tilting toward the cursor). Liquid-metal morph moves to the service pages as accents.
- **Home order:** Hero → intro + location line → numbered statements → key metrics (lime numbers grid) → services (sticky title + lime numbered list) → selected work (device-mockup mosaic with depth/parallax) → client voices → **project screenshot gallery** (replaces awards: a scroll-driven wall of real project screenshots pulled from each project's gallery, giant `IN*DETAIL` title, click opens the case study) → CTA → footer. No team or awards section.
- Everything else in this spec (no pricing, static, SEO, accessibility, fallbacks, deployment, testing) is unchanged.

## 2. Brand

| Element | Decision |
|---|---|
| Name | ARCVANE |
| Descriptor | Digital studio |
| Tagline | "Engineered for attention." |
| Logo | Arc + vane monogram drawn as one continuous line (SVG). Wordmark "ARCVANE" set in Clash Display, tracked wide. In 3D the mark becomes a liquid-chrome blade that turns toward the cursor. |
| Colours | Obsidian `#0A0A0B` (background) · Bone `#EDEBE6` (text) · Signal `#D4FF3A` (accent, used sparingly: CTAs, active states, cursor) · Graphite `#1A1A1D` (surfaces) · Ash `#8A8A8F` (muted text) |
| Type | Clash Display (headlines) · General Sans (body) · JetBrains Mono (labels, counters, metadata). Fontshare fonts are self-hosted as WOFF2. |
| Voice | Short, confident, specific. Results over adjectives. |

Logo files delivered: `logo-mark.svg`, `logo-wordmark.svg`, `logo-full.svg`, favicon set, Open Graph image template.

## 3. Pages

| Route | Content |
|---|---|
| `/` Home | Preloader (logo line-draw + 0→100 mono counter) → WebGPU hero: iridescent liquid-metal form that morphs through 4 shapes (AI / Web / SEO / Social) on scroll, headline split-text reveal → marquee of services → **3D service card stack** (4 cards, tilt + shader surface, expand on hover/tap) → **Selected work** horizontal pinned scroll with WebGL image-distortion hover → **Process** pinned 4-step scroll (Discover · Design · Build · Grow) → stats + client logos → footer CTA with giant wordmark. |
| `/work` | All projects, filter chips by service, grid with WebGL hover distortion. |
| `/work/[slug]` | Generated from content collection: hero media, client/services/year/link meta, Challenge → Solution → Results (with metrics), gallery, "Next project" full-bleed transition. |
| `/services/ai`, `/services/web`, `/services/seo`, `/services/social` | Per-service hero with its own 3D accent (variant of the hero form), what we deliver, how we work, related projects, FAQ, CTA. Branding/content fold into the closest service. |
| `/studio` | Story, principles, tools & technology, (optional) team. |
| `/contact` | "Start a project" multi-step form: services (chips) → project description → timeline → name/email/company/country. Success state with animation. No budget/pricing fields. |
| `/privacy`, `/cookies`, `404` | Legal pages and branded 404 (3D form "lost" state). |

Global: custom cursor (magnetic buttons, label on hover; disabled on touch), page transitions (wipe + hero form persists), sticky minimal nav with full-screen menu overlay, cookie notice.

## 4. Architecture

**Stack:** Astro (static output) · TypeScript · three.js (`three/webgpu`, TSL shaders) · GSAP (ScrollTrigger, SplitText, Flip) · Lenis · plain CSS with design tokens (custom properties). No UI framework.

**Structure**
```
src/
  pages/            routes from §3
  layouts/Base.astro  head/SEO, nav, cursor, transitions
  components/       Astro components (Nav, Footer, ServiceCards, WorkStrip, Process, ContactForm…)
  scripts/
    gl/             renderer.ts (WebGPU→WebGL2), hero.ts, cards.ts, distortion.ts, quality.ts
    motion/         lenis.ts, reveals.ts, transitions.ts, cursor.ts
  content/work/     one Markdown file per project (+ images)
  content/config.ts collection schema (title, client, services[], year, url, cover, metrics[], gallery[])
  styles/           tokens.css, base.css, typography.css
public/             fonts, logo, og images, send.php (Hostinger mailer)
```

**3D/graphics rules**
- Single shared renderer per page; scenes mount into canvases via islands, initialised after first paint (`requestIdleCallback`).
- `three/webgpu` WebGPURenderer, automatically falling back to WebGL2. Shaders written in TSL so both backends share one source.
- `quality.ts` picks a tier (high / medium / static) from GPU support, device memory, screen size and `prefers-reduced-motion`. Static tier shows a pre-rendered poster image with CSS motion only.
- Render loop pauses when the canvas is off-screen or the tab is hidden.

**Content flow:** Markdown in `content/work/` → Astro content collection (schema-validated at build) → `/work`, `/work/[slug]`, home "Selected work", related-projects on service pages.

**Form flow:** Form posts to an endpoint set by env var `PUBLIC_FORM_ENDPOINT`: Formspree on GitHub Pages; `/send.php` on Hostinger. Client-side validation, honeypot field for spam, clear success/error states. Without JS the form still submits as a normal POST.

## 5. SEO & accessibility

- Per-page title/description, canonical, Open Graph + Twitter images, `sitemap.xml`, `robots.txt`, JSON-LD (`Organization`, `ProfessionalService`, `CreativeWork` per project).
- All text is real HTML (never inside canvas). Canvases are `aria-hidden`.
- Keyboard-navigable menu, form and filters; visible focus styles in Signal colour; WCAG AA contrast.
- `prefers-reduced-motion`: no smooth scroll, no pinned scenes, static 3D tier.

## 6. Error handling & fallbacks

- WebGPU unavailable → WebGL2; WebGL unavailable or context lost → static poster, page still complete.
- Fonts use `font-display: swap` with metric-matched fallbacks.
- Form network failure → error message with direct email link; input is kept.
- Missing project image fails the build (schema), not the live site.

## 7. Deployment

- New folder `D:\Arcvane Website`, own git repo, own GitHub repo.
- GitHub Actions workflow builds and deploys to GitHub Pages on push to `main`.
- Same `dist/` uploads to Hostinger `public_html` for the custom domain later.

## 8. Testing & verification

- `astro check` (types) and `astro build` pass with no errors.
- Lighthouse on Home, Work, a case study and Contact (mobile + desktop) meets §1 targets.
- Screenshots of every page at 1440px and 390px, checked visually; console free of errors.
- Fallback checks: WebGL2 path, static tier (reduced motion), form success and error states.

## 9. Content needed from the owner

For each real project: name, client, services, year, live link, 3–6 screenshots, the challenge (1–2 sentences), what was done, and 1–3 results/metrics. Until supplied, the build uses the SMK Residence project plus clearly marked placeholders.

## 10. Out of scope

Blog/CMS, pricing, client logins, multilingual, e-commerce. Any of these can follow as a separate project.
