# Миграция 001: перевод `projects.areas` и `projects.team` в M2M

## Файлы
- `001_m2m_areas_team_up.sql` — создаёт `projects_areas` и `projects_team`, переносит текущие связи из `areas.project` и `team.project_team`. Идемпотентна. Старые колонки не удаляются.
- `001_m2m_areas_team_verify.sql` — сверка количеств, дублей, битых ссылок и предпросмотр связей по проектам (только чтение).
- `001_m2m_areas_team_down.sql` — безопасный откат (удаляет только новые junction-таблицы).

## Порядок выполнения (сначала на тестовой копии!)

### 1. Сделать свежий дамп БД перед запуском
```bash
DB=$(docker ps -q --filter name=mxm-db)
docker exec "$DB" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > ~/pre-m2m-$(date +%F-%H%M).dump
```

### 2. Запустить UP и VERIFY
```bash
docker exec -i "$DB" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < 001_m2m_areas_team_up.sql
docker exec -i "$DB" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < 001_m2m_areas_team_verify.sql
```

### 3. Проверить эталонную настройку M2M в Directus (`categories`)
Перед настройкой полей в Directus можно посмотреть, как сейчас оформлены `projects_categories`:
```sql
SELECT * FROM directus_relations
WHERE many_collection = 'projects_categories' OR one_collection = 'categories';

SELECT collection, field, special, interface, options, display
FROM directus_fields
WHERE collection IN ('projects', 'projects_categories')
  AND field IN ('categories', 'projects_id', 'categories_id', 'sort');
```

### 4. Обновить Directus и Astro
1. В **Directus → Data Model → `projects`**:
   - Временно сохранить/переименовать старые O2M-поля `areas` / `team` (или пересоздать после удаления старой alias-привязки, не трогая сами справочники `areas` и `team`).
   - Создать M2M-поле `areas` → `projects_areas` (`projects_id`, `areas_id`, `sort`).
   - Создать M2M-поле `team` → `projects_team` (`projects_id`, `team_id`, `sort`).
   - Проверить **Public**-политику: разрешить `read` на `projects_areas` и `projects_team` (ограничив видимость опубликованными проектами).
2. В **Astro**:
   - Обновить `src/lib/queries/projects.ts` — запрашивать `areas: [{ areas_id: ['id', 'name'] }]` и `team: [{ team_id: ['id', 'type', 'name', 'link'] }]` (по образцу `categories`).
   - Обновить `src/components/ProjectsIntro.astro` — безопасно разворачивать вложенные `areas_id` / `team_id` с защитой от `null`.
3. Проверить на тестовом стенде (критерий приёмки п. 4 ТЗ):
   - Два проекта используют один и тот же раздел и одного сотрудника одновременно.
   - Добавление связи к проекту B сохраняет связь у проекта A.
   - Удаление связи у проекта B сохраняет справочник и связь у проекта A.
   - Повторное добавление той же пары не создаёт дубликат (`UNIQUE`-ограничение).
4. После подтверждения заказчиком списка из `m2m_candidates.csv` — дозалить восстановленные исторические пары через `INSERT ... ON CONFLICT DO NOTHING`.

## Откат
```bash
docker exec -i "$DB" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < 001_m2m_areas_team_down.sql
```
Если поля в Directus уже были переключены — восстановить БД из `~/pre-m2m-*.dump`.
