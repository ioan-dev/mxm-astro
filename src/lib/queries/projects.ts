import { client, readItems } from '../directus.js';

// Только slug — для getStaticPaths
export async function getAllProjects() {
  return client.request(
    readItems('projects', {
      fields: ['slug'],
      filter: {
        status: { _eq: 'published' },
      },
      limit: -1,
    })
  ) as Promise<{ slug: string }[]>;
}

function normalizeM2MList<T>(items: any, key: string): T[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((entry) => (entry && typeof entry === 'object' && key in entry ? entry[key] : entry))
    .filter((item): item is T => Boolean(item));
}

function normalizeProject(project: any) {
  if (!project) return null;

  const areasM2M = normalizeM2MList<{ id?: number; name?: string }>(project.areas_m2m, 'areas_id');
  const teamM2M = normalizeM2MList<{ id?: number; type?: string; name?: string; link?: string }>(
    project.team_m2m,
    'team_id'
  );

  return {
    ...project,
    // Пока идёт переход с O2M на M2M: берём новые связи, если они заполнены, иначе fallback на старые
    areas: areasM2M.length > 0 ? areasM2M : normalizeM2MList(project.areas, 'areas_id'),
    team: teamM2M.length > 0 ? teamM2M : normalizeM2MList(project.team, 'team_id'),
    categories: Array.isArray(project.categories)
      ? project.categories.filter((c: any) => Boolean(c?.categories_id?.name))
      : [],
  };
}

// Пока только title — будем добавлять поля по мере необходимости
export async function getProjectBySlug(slug: string) {
  const items = (await client.request(
    readItems('projects', {
      filter: {
        slug: { _eq: slug },
        status: { _eq: 'published' },
      },
      fields: [
        'title',
        'slug',
        'sort',
        'date',
        'location_details',
        'seo',
        {
          areas: ['name'],
          areas_m2m: [
            {
              areas_id: ['id', 'name'],
            },
          ],
          location: ['name'],
          categories: [
            {
              categories_id: ['name', 'slug', 'id'],
            },
          ],
          stage: ['name'],
          team: ['type', 'name', 'link'],
          team_m2m: [
            {
              team_id: ['id', 'type', 'name', 'link'],
            },
          ],
          blocks: [
            'collection',
            {
              item: {
                block_projects_hero: ['image', 'layout'],
                block_projects_intro: ['headline', 'editor_left', 'editor_right'],
                block_text: ['*', 'headline'],
                block_images: [
                  'size',
                  'align',
                  {
                    builder: [
                      {
                        item: ['image', 'inverse'],
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
      limit: 1,
    })
  )) as any[];

  return normalizeProject(items[0] ?? null);
}

// Для каталога — список проектов с нужными полями
export async function getAllProjectsForCatalog() {
  const items = (await client.request(
    readItems('projects', {
      fields: [
        'title',
        'slug',
        'date',
        'location_details',
        {
          stage: ['name'],
          categories: [
            {
              categories_id: ['name'],
            },
          ],
          areas: ['name'],
          areas_m2m: [
            {
              areas_id: ['id', 'name'],
            },
          ],
          location: ['name'],
          preview: ['directus_files_id.id', 'directus_files_id.width', 'directus_files_id.height'],
          preview_mobile: ['id', 'width', 'height'],
          blocks: [
            'collection',
            {
              item: {
                block_projects_hero: ['image', 'layout'],
              },
            },
          ],
        },
      ],
      filter: {
        status: { _eq: 'published' },
      },
      limit: -1,
    })
  )) as any[];

  return items.map(normalizeProject).filter(Boolean) as any[];
}

// Заменён top-level await на функцию
export async function getProjects() {
  return client.request(
    readItems('projects', {
      fields: ['title', 'sort', 'slug'],
      filter: {
        status: { _eq: 'published' },
      },
    })
  );
}
