import { client, readSingleton } from '../directus.js';

export type GlobalsData = {
  metrika?: string | null;
  address?: string | null;
};

let cachedGlobals: GlobalsData | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export async function getGlobals(): Promise<GlobalsData> {
  const now = Date.now();
  if (cachedGlobals && now - cachedAt < CACHE_TTL_MS) {
    return cachedGlobals;
  }

  try {
    const result = (await client.request(
      readSingleton('globals', { fields: ['metrika', 'address'] })
    )) as any;
    const data: GlobalsData = result?.data ?? result ?? {};
    cachedGlobals = data;
    cachedAt = now;
    return data;
  } catch (error) {
    console.error('[globals] Failed to fetch from Directus:', error);
    return cachedGlobals ?? {};
  }
}
