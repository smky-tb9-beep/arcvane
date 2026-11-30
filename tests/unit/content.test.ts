import { describe, expect, it } from 'vitest';
import { z } from 'astro/zod';
import { workSchema } from '../../src/lib/workSchema';
import { services } from '../../src/data/services';

const schema = workSchema(() => z.string());
const valid = {
  title: 'SMK Residence', client: 'SMK Residence', services: ['web'], year: 2026,
  url: 'https://example.com', cover: 'cover.jpg', gallery: ['a.jpg'], summary: 'A luxury residence site.',
  challenge: 'c', solution: 's', metrics: [{ label: 'Lighthouse', value: '95' }], order: 1,
};

describe('work schema', () => {
  it('accepts a complete project', () => {
    const r = schema.parse(valid);
    expect(r.featured).toBe(false);
    expect(r.placeholder).toBe(false);
  });
  it('rejects a project with no services', () => {
    expect(schema.safeParse({ ...valid, services: [] }).success).toBe(false);
  });
  it('rejects an unknown service slug', () => {
    expect(schema.safeParse({ ...valid, services: ['print'] }).success).toBe(false);
  });
  it('rejects more than three metrics', () => {
    const m = { label: 'x', value: '1' };
    expect(schema.safeParse({ ...valid, metrics: [m, m, m, m] }).success).toBe(false);
  });
});

describe('services data', () => {
  it('leads with the four core services, then the extended DesignCube-style range', () => {
    expect(services.map((s) => s.slug)).toEqual(['ai', 'web', 'seo', 'social', 'video', 'uiux', 'branding', 'graphic', 'ecommerce', 'apps', 'content', 'consulting']);
    expect(services.slice(0, 4).map((s) => s.name)).toEqual(['AI & Automation', 'Web Development', 'SEO', 'Social Media Marketing']);
  });
  it('never mentions prices', () => {
    const text = JSON.stringify(services);
    expect(text).not.toMatch(/£|\$|\bRs\b|PKR|price|pricing/i);
  });
});
