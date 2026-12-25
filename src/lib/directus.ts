import { createDirectus, rest, readSingleton, readItems } from '@directus/sdk';

const DIRECTUS_URL =
  import.meta.env.DIRECTUS_URL ||
  import.meta.env.PUBLIC_DIRECTUS_URL ||
  'https://cms.max-mikhailov.com';

// Создаём клиент Directus
const client = createDirectus(DIRECTUS_URL).with(rest());

export { client, readSingleton, readItems, DIRECTUS_URL };
