# Max Mikhailov Architecture — Frontend

Фронтенд сайта архитектурного бюро **Max Mikhailov Architecture** (Нижний Новгород). Проект построен на **Astro 6** в SSR-режиме с **Directus CMS** в качестве источника контента и изображений.

## Стек

- **Фреймворк:** [Astro 6](https://astro.build/) (`output: 'server'`, адаптер `@astrojs/node` в режиме `standalone`)
- **CMS:** [Directus](https://directus.io/) (`@directus/sdk`)
- **Изображения:** [`@unpic/astro`](https://unpic.pics/) с `cdn="directus"`
- **Анимации и UI:** GSAP (`ScrollTrigger`, `Flip`, `SplitText`), Lenis, Swiper, `astro-icon`
- **Стили:** PostCSS (`postcss-mixins`, `postcss-custom-media`, `postcss-media-minmax`, `postcss-pxtorem`), темы `dark` / `light` через `data-theme`
- **Деплой:** Docker (multi-stage build на `node:22-alpine`, порт `3000`)

## Страницы

| Маршрут | Файл | Описание |
| :-- | :-- | :-- |
| `/` | `src/pages/index.astro` | Главная страница из блоков Directus (`page_home`): hero со скролл-анимацией, о бюро, команда, избранные проекты, услуги, форма, прелоадер |
| `/about` | `src/pages/about.astro` | Страница «О нас» из `page_about` |
| `/projects` | `src/pages/projects/index.astro` | Каталог проектов с фильтрацией по категориям и локациям |
| `/projects/[slug]` | `src/pages/projects/[slug].astro` | Детальная страница проекта с блочным контентом и переходом к соседним проектам |
| `/contacts` | `src/pages/contacts.astro` | Страница контактов со ссылками из `social_link` |
| `/404` | `src/pages/404.astro` | Страница ошибки 404 |

## Структура проекта

```text
/
├── public/                 # Статические ресурсы (шрифты, SVG, favicon)
├── src/
│   ├── components/         # UI-компоненты и секции страниц
│   │   └── sections/       # HeroImageScroll.astro
│   ├── icons/              # SVG-иконки для astro-icon
│   ├── layouts/            # Layout, LayoutHome, LayoutContacts
│   ├── lib/
│   │   ├── constants.js    # ASSETS_URL для медиа Directus
│   │   ├── directus.ts     # Клиент @directus/sdk
│   │   └── queries/        # Запросы к коллекциям и синглтонам Directus
│   ├── modules/            # JS-модули анимаций и аккордеонов
│   ├── pages/              # SSR-маршруты Astro
│   ├── scripts/            # Общая клиентская логика layout (Lenis, тема)
│   ├── styles/             # Переменные, шрифты, reset, утилиты и типографика
│   └── utils/              # Вспомогательные функции
├── astro.config.mjs
├── Dockerfile
├── postcss.config.cjs
└── tsconfig.json
```

## Локальный запуск

```sh
npm install
npm run dev
```

После запуска сайт доступен на `http://localhost:4321`.

### Команды

| Команда | Действие |
| :-- | :-- |
| `npm run dev` | Запуск dev-сервера |
| `npm run build` | Production-сборка в `./dist/` |
| `npm run preview` | Предпросмотр собранного проекта |
| `npm run astro ...` | CLI-команды Astro |

## Запуск в Docker

```sh
docker build -t mxm-frontend .
docker run -p 3000:3000 mxm-frontend
```

Контейнер слушает `0.0.0.0:3000` (`ENV HOST=0.0.0.0`, `ENV PORT=3000`) и запускает `node ./dist/server/entry.mjs`.

## Подключение к CMS

Адрес Directus и базовый URL медиа задаются в:
- `src/lib/directus.ts`
- `src/lib/constants.js`
- `src/utils/getImageUrl.js`

Для корректной работы локально и на сервере должен быть доступен эндпоинт `https://cms.max-mikhailov.com`.
