import { z } from 'astro/zod';

export const SERVICE_SLUGS = [
  'web', 'platforms', 'ai', 'care', 'ecommerce', 'apps', 'uiux', 'seo', 'social', 'content', 'branding', 'graphic', 'video', 'consulting',
] as const;
export type ServiceSlug = (typeof SERVICE_SLUGS)[number];

/** Portfolio project schema. `image` is Astro's image() helper in the collection, a stub in tests. */
export const workSchema = <T extends z.ZodType>(image: () => T) =>
  z.object({
    title: z.string(),
    client: z.string(),
    services: z.array(z.enum(SERVICE_SLUGS)).min(1),
    year: z.number().int(),
    url: z.url().optional(),
    cover: image(),
    gallery: z.array(image()),
    /** Whole-page captures (desktop, phone) that the 3D showroom screens scroll through on hover. */
    full: image().optional(),
    mobileFull: image().optional(),
    summary: z.string(),
    challenge: z.string(),
    solution: z.string(),
    metrics: z.array(z.object({ label: z.string(), value: z.string() })).max(3),
    featured: z.boolean().default(false),
    order: z.number(),
    placeholder: z.boolean().default(false),
  });
