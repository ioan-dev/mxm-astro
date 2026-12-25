-- Проверка миграции 001 (только чтение).
-- Ожидаемые результаты:
--   - source_areas_links = migrated_areas_links
--   - source_team_links  = migrated_team_links
--   - dup_areas = 0, dup_team = 0

SELECT 'areas' AS entity,
       (SELECT count(*) FROM public.areas WHERE project IS NOT NULL) AS source_links,
       (SELECT count(*) FROM public.projects_areas) AS migrated_links,
       (SELECT count(*) FROM (
           SELECT projects_id, areas_id FROM public.projects_areas
           GROUP BY projects_id, areas_id HAVING count(*) > 1
       ) d) AS duplicates
UNION ALL
SELECT 'team' AS entity,
       (SELECT count(*) FROM public.team WHERE project_team IS NOT NULL) AS source_links,
       (SELECT count(*) FROM public.projects_team) AS migrated_links,
       (SELECT count(*) FROM (
           SELECT projects_id, team_id FROM public.projects_team
           GROUP BY projects_id, team_id HAVING count(*) > 1
       ) d) AS duplicates;

-- Битые ссылки в старых колонках (если были)
SELECT 'orphan_areas_project' AS check_name, a.id, a.name, a.project
FROM public.areas a
LEFT JOIN public.projects p ON p.id = a.project
WHERE a.project IS NOT NULL AND p.id IS NULL;

SELECT 'orphan_team_project' AS check_name, t.id, t.name, t.project_team
FROM public.team t
LEFT JOIN public.projects p ON p.id = t.project_team
WHERE t.project_team IS NOT NULL AND p.id IS NULL;

-- Предпросмотр перенесённых связей по проектам
SELECT p.id, p.slug, p.title, p.status,
       COALESCE(string_agg(DISTINCT a.name, ', ' ORDER BY a.name), '—') AS areas,
       COALESCE(string_agg(DISTINCT t.name, ', ' ORDER BY t.name), '—') AS team
FROM public.projects p
LEFT JOIN public.projects_areas pa ON pa.projects_id = p.id
LEFT JOIN public.areas a ON a.id = pa.areas_id
LEFT JOIN public.projects_team pt ON pt.projects_id = p.id
LEFT JOIN public.team t ON t.id = pt.team_id
WHERE p.status = 'published'
   OR pa.id IS NOT NULL
   OR pt.id IS NOT NULL
GROUP BY p.id, p.slug, p.title, p.status
ORDER BY p.status DESC, p.slug;
