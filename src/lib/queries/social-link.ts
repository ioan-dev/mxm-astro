import { client, readItems } from '../directus.js';

export type SocialLink = { name: string; link: string; type_link?: string };

let cachedLinks: SocialLink[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export async function getSocialLinks(): Promise<SocialLink[]> {
  const now = Date.now();
  if (cachedLinks && now - cachedAt < CACHE_TTL_MS) {
    return cachedLinks;
  }

  try {
    const result = (await client.request(
      readItems('social_link', { fields: ['name', 'link', 'type_link'] })
    )) as any;
    const list = Array.isArray(result)
      ? result
      : Array.isArray(result?.data)
        ? result.data
        : [];
    cachedLinks = list;
    cachedAt = now;
    return list;
  } catch (error) {
    console.error('[social-link] Failed to fetch from Directus:', error);
    return cachedLinks ?? [];
  }
}
