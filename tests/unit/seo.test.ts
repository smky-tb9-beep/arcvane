import { describe, expect, it } from 'vitest';
import { buildMeta, orgJsonLd } from '../../src/lib/seo';

const ctx = { site: 'https://arcsteadstudio.com', base: '/' };
const sub = { site: 'https://user.github.io', base: '/arcvane-website/' };

describe('buildMeta', () => {
  it('uses the brand line as the home title', () => {
    expect(buildMeta({ title: 'Home', description: 'd', path: '/' }, ctx).title).toBe('Arcstead Studio — We build it. We run it. We grow it with you.');
  });

  it('suffixes inner page titles with the brand', () => {
    expect(buildMeta({ title: 'Work', description: 'd', path: '/work' }, ctx).title).toBe('Work — Arcstead Studio');
  });

  it('builds an absolute canonical including the base path', () => {
    expect(buildMeta({ title: 'Work', description: 'd', path: '/work' }, sub).canonical).toBe('https://user.github.io/arcvane-website/work');
    expect(buildMeta({ title: 'Home', description: 'd', path: '/' }, ctx).canonical).toBe('https://arcsteadstudio.com/');
  });

  it('defaults the og image to the absolute default image', () => {
    expect(buildMeta({ title: 'Work', description: 'd', path: '/work' }, sub).og['og:image']).toBe('https://user.github.io/arcvane-website/og/default.png');
  });

  it('adds noindex when asked', () => {
    expect(buildMeta({ title: '404', description: 'd', path: '/404', noindex: true }, ctx).robots).toBe('noindex, follow');
    expect(buildMeta({ title: 'Work', description: 'd', path: '/work' }, ctx).robots).toBe('index, follow');
  });
});

describe('orgJsonLd', () => {
  it('describes Arcstead Studio as an organization and professional service', () => {
    const j = orgJsonLd(ctx) as Record<string, unknown>;
    expect(j['@type']).toEqual(['Organization', 'ProfessionalService']);
    expect(j.name).toBe('Arcstead Studio');
    expect(j.url).toBe('https://arcsteadstudio.com/');
  });
});
