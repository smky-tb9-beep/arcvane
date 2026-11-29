import { getCollection, type CollectionEntry } from 'astro:content';

export type Work = CollectionEntry<'work'>;

export const getAllWork = async (): Promise<Work[]> =>
  (await getCollection('work')).sort((a, b) => a.data.order - b.data.order);

export const getFeaturedWork = async (): Promise<Work[]> => (await getAllWork()).filter((w) => w.data.featured);
