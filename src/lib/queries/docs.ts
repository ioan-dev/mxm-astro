import { client, readItems } from '../directus.js';

export type DocPage = {
  id?: number;
  name?: string | null;
  slug?: string | null;
  rich?: string | null;
  seo?: {
    title?: string | null;
    meta_description?: string | null;
    no_index?: boolean | null;
    no_follow?: boolean | null;
  } | null;
  date_updated?: string | null;
};

export async function getDocBySlug(slug: string): Promise<DocPage | null> {
  if (!slug) return null;

  try {
    const items = (await client.request(
      readItems('docs', {
        filter: {
          slug: { _eq: slug },
          status: { _eq: 'published' },
        },
        fields: ['id', 'name', 'slug', 'rich', 'seo', 'date_updated'],
        limit: 1,
      })
    )) as DocPage[];

    return Array.isArray(items) ? (items[0] ?? null) : null;
  } catch (error) {
    console.error(`[docs] Failed to fetch doc "${slug}":`, error);
    return null;
  }
}
