export const DEFAULT_RSS_AI_INSTRUCTION = `Задача: реализуй на нашем сайте автоматический импорт, обновление и отображение статей блога через RSS 2.0 ленту внешнего сайта-источника (SAV AI).

====================================================================
1. ИСТОЧНИКИ RSS (БЕЗ КЛЮЧЕЙ И АВТОРИЗАЦИИ — ЛЕНТА ПУБЛИЧНАЯ)
====================================================================
- Основной URL: https://savbot.ru/rss.xml
- Зеркальный URL (альтернативный путь): https://savbot.ru/feed.xml
- Резервные домены (если основной домен недоступен или переехал, перебирай по очереди при сетевой ошибке, таймауте или HTTP >= 500):
  1) https://savbot.ru/rss.xml
  2) https://sav-ai.ru/rss.xml
  3) https://aisav.ru/rss.xml
  4) https://ai-greenland.ru/rss.xml
  5) https://aisav.online/rss.xml
  (при недоступности \`/rss.xml\` на конкретном домене также пробуй \`/feed.xml\`)
- Поддерживаемые query-параметры:
  - \`?limit=100\` (от 1 до 200 последних публикаций, по умолчанию 100)
  - \`?category=название_категории\` (опциональный фильтр по рубрике в любом регистре, URL-encoded)
- Авторизация и API-ключи НЕ требуются (лента публичная, read-only, отдача с \`Cache-Control: no-cache, must-revalidate\`).

====================================================================
2. СТРУКТУРА XML И ВСЕ ДОСТУПНЫЕ ПОЛЯ (<item>)
====================================================================
В ленте подключены пространства имён:
xmlns:content="http://purl.org/rss/1.0/modules/content/"
xmlns:atom="http://www.w3.org/2005/Atom"
xmlns:dc="http://purl.org/dc/elements/1.1/"
xmlns:media="http://search.yahoo.com/mrss/"
xmlns:sav="https://<текущий-домен>/ns/blog"
(Важно: поскольку лента может отдаваться с любого из 5 резервных доменов, namespace URI для \`sav:\` зависит от домена — парси теги по префиксу \`sav:\` / локальному имени или проверяй суффикс \`/ns/blog\`.)

Каждая запись \`<item>\` содержит:
- Стандартные RSS / Atom / Media теги:
  - \`<title>\` — заголовок статьи
  - \`<link>\` и \`<guid isPermaLink="true">\` — каноническая ссылка на статью
  - \`<pubDate>\` — дата публикации (RFC 822)
  - \`<atom:updated>\` — дата последнего обновления (ISO 8601)
  - \`<category>\` — рубрика статьи
  - \`<author>\` и \`<dc:creator>\` — автор
  - \`<description>\` — краткий анонс / лид (CDATA)
  - \`<enclosure url="..." type="..." />\` — медиа-обложка для списков (для видеопостов \`type\` может быть \`video/mp4\`, для фотопостов — \`image/jpeg|png|webp\`)
  - \`<media:thumbnail url="..." />\` — всегда URL КАРТИНКИ (безопасен для OpenGraph / заглушек, никогда не .mp4)
  - \`<media:content url="..." medium="image|video" type="..." />\` — все скачанные фото и воспроизводимые видео (<= 20 МБ)
  - \`<content:encoded>\` — ПОЛНЫЙ семантический HTML статьи в CDATA (без обрезки!)
- Расширенные теги \`sav:*\`:
  - \`<sav:id>\` — уникальный неизменный ID статьи (например \`art_tg_...\`) — ОСНОВНОЙ КЛЮЧ ДЕДУПЛИКАЦИИ!
  - \`<sav:slug>\` — URL slug
  - \`<sav:publishedAt>\` — ISO 8601 дата создания
  - \`<sav:updatedAt>\` — ISO 8601 дата обновления (сравнивай с сохранённой в БД, чтобы обновлять отредактированные в Telegram посты!)
  - \`<sav:category>\` — категория
  - \`<sav:readTimeMinutes>\` — время чтения (число)
  - \`<sav:authorName>\`, \`<sav:authorRole>\` — имя и роль автора (например \`Telegram @SAV_AI\`)
  - \`<sav:coverImage>\` — всегда валидный URL КАРТИНКИ-обложки (для SEO/OpenGraph \`og:image\`, Schema.org \`image\` и карточек без видео)
  - \`<sav:coverVideo>\` — прямой URL ВИДЕО-обложки (\`.mp4\` / \`.webm\` / \`.mov\`), если публикация начинается с видео или является видеопостом (пустая строка, если видео нет или оно > 20 МБ)
  - \`<sav:seoTitle>\`, \`<sav:seoDescription>\`, \`<sav:seoKeywords>\` — готовые SEO-метатеги
  - \`<sav:telegramPostUrl>\` — ссылка на оригинальный пост в Telegram
  - \`<sav:telegramChannel>\` — \`@username\` или название канала
  - \`<sav:mediaJson>\` — JSON-массив всех медиа в CDATA:
    Array<{
      type: "photo" | "video",
      url?: string,         // прямой URL файла (для фото и воспроизводимых видео <= 20 МБ)
      posterUrl?: string,   // превью-картинка (использовать ТОЛЬКО если tooLarge === true!)
      postUrl?: string,     // ссылка на пост в Telegram
      tooLarge?: boolean,   // true, если видео > 20 МБ (тогда url отсутствует, рендерь карточку со ссылкой на postUrl)
      sizeMb?: number,
      width?: number,
      height?: number,
      duration?: number,
      caption?: string
    }>
  - \`<sav:buttonsJson>\` — JSON 2D-массив inline/rich-кнопок в CDATA:
    Array<Array<{ text: string, url: string, isTelegramFallback?: boolean }>>
  - \`<sav:contentMarkdown>\` — ПОЛНЫЙ исходный Markdown статьи в CDATA (включая спецблоки \`tg-*\` и Rich-разметку Telegram).

====================================================================
3. КРИТИЧЕСКИЕ ПРАВИЛА ОТОБРАЖЕНИЯ (ОБЯЗАТЕЛЬНО СОБЛЮДАТЬ!)
====================================================================
1) ОБЛОЖКА ТОЛЬКО В СПИСКАХ, ВНУТРИ ПОСТА НЕ ДУБЛИРОВАТЬ:
   - Обложка (\`sav:coverVideo\`, \`sav:coverImage\`, \`media:thumbnail\`, \`enclosure\`) нужна ТОЛЬКО:
     а) для карточек в списке/каталоге статей (\`/blog\`);
     б) для невидимых SEO-метатегов (\`og:image\`, \`twitter:image\`, JSON-LD \`TechArticle.image\` — туда всегда передавай ТОЛЬКО картинку \`sav:coverImage\`, никогда \`.mp4\`!).
   - На самой странице статьи (\`/blog/:slug\`) НЕ ВЫВОДИ отдельный блок обложки (ни картинку, ни видео) в шапке поста!
   - Внутри статьи в шапке показывай только метаданные (рубрика, дата, время чтения, заголовок, лид/excerpt, автор), а затем сразу тело поста из \`<sav:contentMarkdown>\` (или \`<content:encoded>\`) — вся структура (видео, фото, галерея/альбом, кнопки) уже находится внутри текста статьи и не должна дублироваться дважды!

2) ВИДЕООБЛОЖКА В СПИСКАХ И ВИДЕО В ПОСТЕ — БЕЗ СКРИНШОТОВ-ПОСТЕРОВ:
   - Если у статьи есть воспроизводимое видео (\`sav:coverVideo\` непустой, или \`enclosure\` с \`type="video/..."\`, или первый видеоэлемент в \`sav:mediaJson\` с \`url && !tooLarge\`):
     в карточке списка статей рендерь непосредственно \`<video src={videoUrl} autoPlay muted loop playsInline preload="auto" />\` **БЕЗ атрибута \`poster\`** (не накладывай скриншот первого кадра поверх видео!).
   - Внутри самой статьи (блоки \`tg-video\` и видео внутри \`tg-gallery\`), если \`!tooLarge && url\`, также рендерь \`<video src={url} controls playsInline preload="auto" />\` **БЕЗ атрибута \`poster\`**.
   - \`posterUrl\` используй ИСКЛЮЧИТЕЛЬНО для карточки-заглушки, когда \`tooLarge === true\` (видео тяжелее 20 МБ не загружается напрямую — показывается превью с кнопкой «Смотреть видео в Telegram» по ссылке \`postUrl\`).

3) СОХРАНЕНИЕ АБЗАЦЕВ И ПЕРЕНОСОВ СТРОК (В ТЕКСТЕ И В БЛОКАХ КОДА):
   - При рендере \`<sav:contentMarkdown>\` обязательно сохраняй одиночные переносы строк (\`\\n\` -> \`<br />\`) в обычных абзацах, цитатах и списках, НО не преобразуй переносы внутри узлов \`code\`, \`inlineCode\`, \`html\`, \`yaml\`, \`toml\`.
   - Для блоков кода (\`<pre>\` и \`<code>\`) обязательно применяй CSS \`white-space: pre-wrap; word-break: break-word;\`, чтобы многострочные фрагменты кода и абзацы внутри кода из Telegram-постов отображались с сохранением всех переносов строк и отступов, а не сливались в одну строку!

====================================================================
4. КАК ПАРСИТЬ И РЕНДЕРИТЬ КОНТЕНТ (TELEGRAM RICH-ПОСТЫ)
====================================================================
Выбери один из двух вариантов в зависимости от стека нашего сайта:

ВАРИАНТ А (Рекомендуемый — рендер из \`<sav:contentMarkdown>\` через \`react-markdown\` + \`remark-gfm\` + сохранение переносов строк):
Не включай raw HTML (\`rehype-raw\`) — весь контент переведён в безопасный Markdown + JSON fenced-блоки:

1) Блок видео \`\`\`tg-video\\n{...}\\n\`\`\`:
   - Парси JSON как \`TgMediaItem\`.
   - Если \`!tooLarge && url\`: рендерь \`<video src={url} controls playsInline preload="auto" />\` (БЕЗ \`poster\`!).
   - Если \`tooLarge\` или нет \`url\`: рендерь карточку-превью с \`posterUrl\` (если есть) и кнопкой-ссылкой «Смотреть видео в Telegram» на \`postUrl\`.

2) Блок галереи/альбома/слайд-шоу \`\`\`tg-gallery\\n[...]\\n\`\`\`:
   - Парси JSON как \`TgMediaItem[]\`.
   - Фото выводи адаптивной сеткой (1/2/3 колонки + лайтбокс по клику), видео внутри массива рендерь тем же компонентом видео (без \`poster\` при \`!tooLarge\`).

3) Блок кнопок \`\`\`tg-buttons\\n[[...]]\\n\`\`\`:
   - Парси JSON как \`TgButtonItem[][]\` (строки кнопок) и рендерь кликабельные CTA-кнопки (\`target="_blank" rel="noopener noreferrer"\`).

4) Блок свёрнутых цитат, спойлеров и раскрывающихся секций \`\`\`tg-collapse\\n{...}\\n\`\`\`:
   - Парси JSON формата:
     {
       markdown: string,   // вложенный Markdown (рекурсивно рендерь этим же Markdown-компонентом с сохранением переносов строк!)
       summary?: string,   // заголовок раскрывающегося блока (RichBlockDetails / Thinking)
       credit?: string,    // подпись автора цитаты (RichBlockExpandableBlockQuotation)
       isOpen?: boolean    // открыт ли блок по умолчанию
     }
   - Если передан \`summary\`: рендерь интерактивный аккордеон с начальным состоянием \`Boolean(isOpen)\`.
   - Если \`summary\` НЕ передан: рендерь как свёрнутую цитату Telegram — превью с градиентным затемнением внизу и кнопкой «Развернуть цитату» / «Свернуть цитату» (если есть \`credit\`, показывай \`— {credit}\`).

5) Таблицы, чек-листы и код:
   - Таблицы GFM (\`| ... | ... |\`) оборачивай в контейнер с \`overflow-x-auto\`.
   - Чек-листы (\`- [x] ...\` и \`- [ ] ...\`, класс \`contains-task-list\`) — стилизуй кастомные чекбоксы.
   - Блоки кода (\`\`\`...\`\`\`) и инлайн-код обязательно рендерь с \`white-space: pre-wrap; word-break: break-word;\` чтобы сохранять абзацы!
   - Допустимые схемы ссылок: \`https://\`, \`http://\`, \`mailto:\`, \`tel:\`, \`tg://\`, а также относительные \`/...\` (блокируй \`javascript:\` и \`data:\`).

ВАРИАНТ Б (Если сайт рендерит готовый HTML из \`<content:encoded>\`):
Источник уже отдаёт в \`<content:encoded>\` готовый HTML (включая \`<figure><video controls autoplay muted loop playsinline preload="auto" src="..."></video></figure>\` без \`poster\`, \`<pre><code>\`, \`<details><summary>\`, \`<blockquote class="tg-expandable-quote">\`, \`<table>\`).
- Прогоняй HTML через санитайзер (\`DOMPurify\` / \`sanitize-html\`), разрешив теги \`details\`, \`summary\`, \`cite\`, \`table\`, \`thead\`, \`tbody\`, \`tr\`, \`th\`, \`td\`, \`blockquote\`, \`figure\`, \`figcaption\`, \`video\`, \`img\`, \`pre\`, \`code\` и атрибуты \`src\`, \`controls\`, \`autoplay\`, \`muted\`, \`loop\`, \`playsinline\`, \`preload\`, \`open\`.
- Добавь CSS \`pre, code { white-space: pre-wrap; word-break: break-word; }\` для сохранения абзацев в коде.
- На странице статьи не добавляй сверху отдельную обложку поверх \`<content:encoded>\`.
- При необходимости бери \`<sav:buttonsJson>\` и рендерь кнопки под статьёй.

====================================================================
5. АРХИТЕКТУРА СИНХРОНИЗАЦИИ И БЕЗОПАСНОСТЬ НА НАШЕМ САЙТЕ
====================================================================
1) Поля таблицы/модели статей в БД:
   - \`external_id TEXT UNIQUE\` (\`sav:id || guid || link\`)
   - \`external_updated_at TEXT\` (\`sav:updatedAt || atom:updated\`)
   - \`cover_image_url TEXT\` (\`sav:coverImage || media:thumbnail\`, всегда картинка для OG/фолбэка)
   - \`cover_video_url TEXT\` (\`sav:coverVideo\` или видео из \`enclosure\` / \`sav:mediaJson\` без \`tooLarge\`, для списка постов)
   - \`source_url TEXT\`, \`telegram_post_url TEXT\`, \`media_json TEXT\`, \`buttons_json TEXT\`
2) Серверная функция \`syncSavRssFeed()\`:
   - По очереди перебирает 5 доменов (\`/rss.xml\`, при сбое \`/feed.xml\`) с таймаутом 15 сек на попытку, пока не получит HTTP 200 и валидный \`<rss>\`.
   - Парсит XML (\`fast-xml-parser\`) с сохранением CDATA и тегов с префиксом \`sav:\` / \`content:encoded\` / \`media:\`.
   - Для каждого \`<item>\`:
     - Дедупликация по \`external_id = sav:id || guid || link\`.
     - Если статьи нет — создаёт запись (\`is_published = true\`, \`published_at = sav:publishedAt || pubDate\`, уникальный \`slug = sav:slug\`).
     - Если статья есть и \`external_updated_at !== incomingUpdatedAt\` — обновляет заголовок, анонс, текст, \`cover_image_url\`, \`cover_video_url\`, SEO-поля, \`media_json\`, \`buttons_json\`.
     - Если \`updatedAt\` не изменился — пропускает.
3) Планировщик:
   - Автосинхронизация каждые 10 минут (+ первый запуск через 10 секунд после старта сервера).
   - Ручной запуск в админке: кнопка «Синхронизировать RSS сейчас» -> \`POST /api/blog/sync-rss\` (возвращает статистику: добавлено / обновлено / пропущено и домен-источник).
4) Безопасность:
   - Парсинг RSS строго на бэкенде (нет CORS-проблем, нет утечек);
   - Белый список протоколов URL (\`https:\`, \`http:\`, \`mailto:\`, \`tel:\`, \`tg:\`, \`/...\`);
   - Только параметризованные SQL-запросы.
`;
