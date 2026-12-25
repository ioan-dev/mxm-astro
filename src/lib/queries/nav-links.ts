import { client, readItems } from '../directus.js';

export type NavLink = { name: string; slug: string };

let cachedLinks: NavLink[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export async function getNavLinks(): Promise<NavLink[]> {
  const now = Date.now();
  if (cachedLinks && now - cachedAt < CACHE_TTL_MS) {
    return cachedLinks;
  }

  try {
    const result = (await client.request(
      readItems('nav_links', { fields: ['name', 'slug'] })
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
    console.error('[nav-links] Failed to fetch from Directus:', error);
    return cachedLinks ?? [];
  }
}
