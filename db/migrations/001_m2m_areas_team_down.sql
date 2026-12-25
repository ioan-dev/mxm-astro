-- Откат миграции 001 (DOWN).
-- Удаляет только новые junction-таблицы.
-- Старые колонки areas.project и team.project_team не затрагивались,
-- поэтому все исходные O2M-связи остаются на месте.
--
-- ВАЖНО: если в Directus уже успели переключить поля projects.areas /
-- projects.team на M2M — сначала верните конфигурацию Directus/Astro
-- (или восстановите снимок БД).

BEGIN;

DROP TABLE IF EXISTS public.projects_areas;
DROP TABLE IF EXISTS public.projects_team;

COMMIT;
