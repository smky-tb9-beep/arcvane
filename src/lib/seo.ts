import { joinBase } from './url';

export const BRAND = 'ARCVANE';
export const TAGLINE = 'Engineered for attention.';
export const EMAIL = 'hello@arcvane.com';

export type SiteCtx = { site: string; base: string };
export type MetaInput = { title: string; description: string; path: string; image?: string; noindex?: boolean };
export type Meta = { title: string; description: string; canonical: string; robots: string; og: Record<string, string> };

export const absolute = (ctx: SiteCtx, path: string): string => {
  if (/^https?:/.test(path)) return path;
  // Asset URLs from Astro (e.g. ImageMetadata.src) already include the base path.
  const based = ctx.base !== '/' && path.startsWith(ctx.base) ? path : joinBase(ctx.base, path);
  return ctx.site.replace(/\/$/, '') + based;
};

export function buildMeta(input: MetaInput, ctx: SiteCtx): Meta {
  const isHome = input.path === '/' || input.path === '';
  const title = isHome ? `${BRAND} — ${TAGLINE}` : `${input.title} — ${BRAND}`;
  const canonical = absolute(ctx, input.path || '/');
  const image = absolute(ctx, input.image ?? '/og/default.png');
  return {
    title,
    description: input.description,
    canonical,
    robots: input.noindex ? 'noindex, follow' : 'index, follow',
    og: {
      'og:type': 'website',
      'og:site_name': BRAND,
      'og:title': title,
      'og:description': input.description,
      'og:url': canonical,
      'og:image': image,
      'twitter:card': 'summary_large_image',
      'twitter:image': image,
    },
  };
}

export function orgJsonLd(ctx: SiteCtx): object {
  return {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'ProfessionalService'],
    name: BRAND,
    slogan: TAGLINE,
    url: absolute(ctx, '/'),
    logo: absolute(ctx, '/logo-mark.svg'),
    email: EMAIL,
    description: 'Digital studio for AI & automation, web development, SEO and social media marketing.',
    areaServed: 'Worldwide',
  };
}

export function workJsonLd(ctx: SiteCtx, w: { title: string; client: string; year: number; slug: string; image: string; summary: string }): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: w.title,
    about: w.summary,
    dateCreated: String(w.year),
    url: absolute(ctx, `/work/${w.slug}`),
    image: absolute(ctx, w.image),
    creator: { '@type': 'Organization', name: BRAND },
    sourceOrganization: w.client,
  };
}
