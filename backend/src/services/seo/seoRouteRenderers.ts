import { query } from '../../db/database';
import {
  DIRECT_LOGO_URL,
  DIRECT_OG_IMAGE_URL,
  escapeHtml,
  extractFaqFromMarkdown,
  markdownToSemanticHtml,
  slugifyProduct,
  stripHtmlTags
} from './seoHelpers';
import {
  renderClusterPageHtml,
  renderSolutionsHubHtml,
  resolveSeoClusterData
} from './seoClusters';

export interface RenderedPageResult {
  statusCode: number;
  pageTitle: string;
  pageDescription: string;
  pageKeywords?: string;
  ogType?: 'website' | 'article' | 'product';
  ogImage?: string;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
  jsonLdGraph: any[];
  mainContent: string;
}

function isVideoCoverUrl(url?: string | null): boolean {
  return typeof url === 'string' && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url.trim());
}

function validImg(url?: string | null): string {
  if (url && /^https?:\/\//i.test(url.trim()) && !isVideoCoverUrl(url)) return url.trim();
  return DIRECT_OG_IMAGE_URL;
}

export async function renderRouteContent(
  urlPath: string,
  effectiveHost: string,
  siteName: string
): Promise<RenderedPageResult> {
  const baseUrl = `https://${effectiveHost}`;
  const cleanPath = (urlPath || '/').split('?')[0].replace(/\/+$/, '') || '/';

  const orgRef = { '@id': `${baseUrl}/#organization` };
  const websiteRef = { '@id': `${baseUrl}/#website` };

  const baseGraph: any[] = [
    {
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: siteName,
      url: baseUrl,
      logo: {
        '@type': 'ImageObject',
        url: DIRECT_LOGO_URL
      },
      sameAs: ['https://t.me/SAV_AI', 'https://vkvideo.ru/playlist/-194001985_4'],
      description: 'Платформа разработки и внедрения автономных ИИ-агентов, голосовых роботов и нейросетевых сотрудников 24/7.'
    },
    {
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      url: baseUrl,
      name: siteName,
      publisher: orgRef,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}/marketplace?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    },
    ...[
      { id: 'nav-marketplace', name: 'Маркетплейс ИИ-решений', path: '/marketplace', desc: 'Каталог готовых ИИ-агентов и ботов для бизнеса' },
      { id: 'nav-calculator', name: 'Калькулятор окупаемости', path: '/calculator', desc: 'Расчет экономии ФОТ и сметы внедрения в 228 городах РФ' },
      { id: 'nav-solutions', name: 'Отраслевые решения', path: '/solutions', desc: 'ИИ-продавцы для 50 отраслей бизнеса' },
      { id: 'nav-plans', name: 'Тарифы ИИ-продавца', path: '/ai-seller/plans', desc: 'Пакеты внедрения и ежемесячной поддержки' },
      { id: 'nav-blog', name: 'Блог и кейсы', path: '/blog', desc: 'Статьи, руководства и разборы автоматизации' },
      { id: 'nav-experts', name: 'Эксперты и партнёры', path: '/experts', desc: 'Сертифицированные архитекторы ИИ и партнёрская программа' }
    ].map((nav) => ({
      '@type': 'SiteNavigationElement',
      '@id': `${baseUrl}/#${nav.id}`,
      name: nav.name,
      description: nav.desc,
      url: `${baseUrl}${nav.path}`
    }))
  ];

  // 0. Private / noindex routes
  if (
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/system-admin') ||
    cleanPath.startsWith('/ai-seller/result') ||
    cleanPath.startsWith('/experts/history') ||
    cleanPath === '/gallery' ||
    cleanPath.startsWith('/profile')
  ) {
    return {
      statusCode: 200,
      pageTitle: `Служебный раздел — ${siteName}`,
      pageDescription: 'Закрытый или пользовательский раздел платформы SAV AI.',
      noindex: true,
      jsonLdGraph: baseGraph,
      mainContent: `<main><h1>${escapeHtml(siteName)}</h1><p>Служебный интерфейс платформы.</p></main>`
    };
  }

  // 1. Domain-specific Home override (Greenland / SAVBOT)
  if (cleanPath === '/' && effectiveHost === 'ai-greenland.ru') {
    return {
      statusCode: 200,
      pageTitle: 'Гренландия — Суверенная цифровая экосистема и партнерская сеть SAV AI',
      pageDescription: 'Закрытое сообщество партнеров и интеграторов SAV AI: обучение, база знаний, комиссионные до 50% и совместное масштабирование ИИ-проектов.',
      jsonLdGraph: baseGraph,
      mainContent: `
        <main>
          <h1>Гренландия — Суверенная цифровая экосистема SAV AI</h1>
          <h2>Сообщество партнеров, интеграторов и архитекторов ИИ</h2>
          <p>Партнерская экосистема SAV AI объединяет инструменты для монетизации нейросетевых решений, единую базу знаний и распределение заказов от корпоративных клиентов.</p>
          <nav><a href="/marketplace">Маркетплейс ИИ</a> | <a href="/calculator">Калькулятор</a> | <a href="/blog">Блог SAV AI</a></nav>
        </main>
      `
    };
  }

  if (cleanPath === '/' && effectiveHost === 'savbot.ru') {
    return {
      statusCode: 200,
      pageTitle: 'SAVBOT — Автономные умные боты и нейро-помощники для бизнеса под ключ',
      pageDescription: 'Создание и внедрение Telegram-ботов с искусственным интеллектом, голосовых роботов и автоворонок продаж 24/7.',
      jsonLdGraph: baseGraph,
      mainContent: `
        <main>
          <h1>SAVBOT — Интеллектуальные чат-боты и цифровые ассистенты</h1>
          <h2>Нейросетевые боты для продаж, поддержки клиентов и автоматизации рутины 24/7</h2>
          <p>SAVBOT автоматизирует общение с клиентами в Telegram, WhatsApp и на сайте: мгновенная реакция, контекст диалога, интеграция с CRM и прием оплат.</p>
          <nav><a href="/marketplace">Каталог ботов</a> | <a href="/calculator">Рассчитать смету</a> | <a href="/blog">Статьи и кейсы</a></nav>
        </main>
      `
    };
  }

  // 2. Main Landing Page `/`
  if (cleanPath === '/') {
    const homeFaq = [
      {
        q: 'Сколько стоит внедрение ИИ-сотрудника под ключ?',
        a: 'Стоимость зависит от количества каналов и интеграций: тарифы начинаются от 3 600 ₽/мес (Лайт) или от 18 000 ₽ за разовую разработку под ключ.'
      },
      {
        q: 'Как быстро окупается ИИ-продавец в отделе продаж?',
        a: 'В среднем внедрение окупается за 14–45 дней за счет мгновенной обработки заявок 24/7 и экономии фонда оплаты труда.'
      },
      {
        q: 'С какими CRM и мессенджерами интегрируется SAV AI?',
        a: 'Платформа интегрируется с amoCRM, Битрикс24, Telegram, WhatsApp, ВКонтакте, Avito, виджетами сайта и 1С/ERP по API.'
      }
    ];

    return {
      statusCode: 200,
      pageTitle: `${siteName} — Платформа автономных ИИ-агентов и автоматизации бизнеса`,
      pageDescription: 'Разработка и внедрение автономных ИИ-продавцов, голосовых роботов и нейро-сотрудников 24/7. Расчет окупаемости для 228 городов РФ и смета онлайн.',
      pageKeywords: 'ИИ агенты, ИИ продавец, автоматизация бизнеса, нейро-сотрудник, чат бот для бизнеса, SAV AI',
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'SoftwareApplication',
          name: `${siteName} Platform`,
          operatingSystem: 'Web, Telegram, All',
          applicationCategory: 'BusinessApplication',
          offers: { '@type': 'Offer', price: '3600', priceCurrency: 'RUB' },
          description: 'Платформа проектирования, расчета смет и внедрения ИИ-агентов для отделов продаж и поддержки.'
        },
        {
          '@type': 'FAQPage',
          mainEntity: homeFaq.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a }
          }))
        }
      ],
      mainContent: `
        <main>
          <h1>SAV AI — Платформа автономных ИИ-агентов и роботизации бизнеса</h1>
          <h2>Нейро-сотрудники, ИИ-продавцы и комплексная автоматизация продаж 24/7</h2>
          <p>SAV AI проектирует, обучает и внедряет цифровых сотрудников под ключ. Наши ИИ-агенты берут на себя первичное общение с клиентами, квалификацию лидов, расчет смет, ведение сделок в CRM и формирование коммерческих предложений без выходных.</p>
          <nav>
            <ul>
              <li><a href="/marketplace">Маркетплейс готовых ИИ-решений (200+ ниш)</a></li>
              <li><a href="/calculator">Онлайн-калькулятор окупаемости и сметы (228 городов РФ)</a></li>
              <li><a href="/solutions">Отраслевые решения для 50 сфер бизнеса</a></li>
              <li><a href="/ai-seller/plans">Тарифы ИИ-продавца</a></li>
              <li><a href="/blog">База знаний и блог об ИИ-автоматизации</a></li>
              <li><a href="/experts">Реестр сертифицированных экспертов и архитекторов ИИ</a></li>
              <li><a href="/partner">Партнерская экосистема (до 50% комиссии)</a></li>
            </ul>
          </nav>
          <section>
            <h2>Ключевые направления автоматизации</h2>
            <article><h3>Отдел продаж и дожим клиентов</h3><p>Мгновенный ответ в Telegram, WhatsApp и чате сайта, выявление потребностей и интеграция с amoCRM/Битрикс24.</p></article>
            <article><h3>Голосовой Call-центр</h3><p>Интеллектуальные голосовые роботы с естественной речью для подтверждения заказов и записи клиентов.</p></article>
            <article><h3>HR и скрининг резюме</h3><p>Автоматический первичный отбор кандидатов и назначение финальных интервью.</p></article>
          </section>
          <section>
            <h2>Частые вопросы</h2>
            ${homeFaq.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
          </section>
        </main>
      `
    };
  }

  // 3. Blog Category Page `/blog/category/:category`
  if (cleanPath.startsWith('/blog/category/')) {
    const rawCat = cleanPath.replace('/blog/category/', '').trim();
    const decodedCat = decodeURIComponent(rawCat);
    const articles = await query(
      `SELECT slug, title, category, excerpt, read_time_minutes, created_at FROM blog_articles WHERE is_published = TRUE AND LOWER(category) = LOWER($1) ORDER BY created_at DESC LIMIT 100`,
      [decodedCat]
    ).catch(() => []);

    if (!articles || articles.length === 0) {
      return {
        statusCode: 404,
        pageTitle: `Рубрика «${escapeHtml(decodedCat)}» не найдена — Блог SAV AI`,
        pageDescription: 'Запрашиваемая рубрика статей не найдена.',
        noindex: true,
        jsonLdGraph: baseGraph,
        mainContent: `<main><h1>Рубрика не найдена</h1><p><a href="/blog">Вернуться ко всем статьям блога SAV AI</a></p></main>`
      };
    }

    const catUrl = `${baseUrl}/blog/category/${encodeURIComponent(decodedCat)}`;
    return {
      statusCode: 200,
      pageTitle: `${decodedCat} — Статьи и кейсы в блоге SAV AI`,
      pageDescription: `Практические статьи, инструкции и кейсы по теме «${decodedCat}» в блоге SAV AI.`,
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'CollectionPage',
          '@id': `${catUrl}#webpage`,
          url: catUrl,
          name: `${decodedCat} — Блог SAV AI`,
          isPartOf: websiteRef
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Главная', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Блог SAV AI', item: `${baseUrl}/blog` },
            { '@type': 'ListItem', position: 3, name: decodedCat, item: catUrl }
          ]
        }
      ],
      mainContent: `
        <main>
          <nav><a href="/">Главная</a> / <a href="/blog">Блог</a> / <span>${escapeHtml(decodedCat)}</span></nav>
          <h1>Рубрика: ${escapeHtml(decodedCat)}</h1>
          <section>
            ${articles
              .map(
                (a: any) => `
              <article>
                <h2><a href="/blog/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a></h2>
                <p>Время чтения: ${a.read_time_minutes || 5} мин</p>
                <p>${escapeHtml(a.excerpt || '')}</p>
              </article>`
              )
              .join('')}
          </section>
        </main>
      `
    };
  }

  // 4. Blog Index `/blog` or Single Article `/blog/:slug`
  if (cleanPath === '/blog' || cleanPath.startsWith('/blog/')) {
    const slug = cleanPath === '/blog' ? '' : decodeURIComponent(cleanPath.replace(/^\/blog\//, ''));

    if (slug) {
      const rows = await query(
        `SELECT * FROM blog_articles WHERE (slug = $1 OR id = $1) AND is_published = TRUE LIMIT 1`,
        [slug]
      ).catch(() => []);

      if (!rows || rows.length === 0) {
        return {
          statusCode: 404,
          pageTitle: 'Статья не найдена — Блог SAV AI',
          pageDescription: 'Запрашиваемая публикация не найдена или снята с публикации.',
          noindex: true,
          jsonLdGraph: baseGraph,
          mainContent: `<main><h1>Статья не найдена</h1><p>Публикация не найдена. <a href="/blog">Перейти в каталог статей SAV AI</a>.</p></main>`
        };
      }

      const art = rows[0];
      const related = await query(
        `SELECT slug, title, category, excerpt FROM blog_articles WHERE id != $1 AND is_published = TRUE ORDER BY (category = $2) DESC, created_at DESC LIMIT 3`,
        [art.id, art.category]
      ).catch(() => []);

      const articleUrl = `${baseUrl}/blog/${encodeURIComponent(art.slug)}`;
      const coverImg = validImg(art.cover_image_url);
      const bodyHtml = markdownToSemanticHtml(art.content_markdown || '');
      const faqEntries = extractFaqFromMarkdown(art.content_markdown || '');

      const graph: any[] = [
        ...baseGraph,
        {
          '@type': 'TechArticle',
          headline: art.title,
          description: art.seo_description || art.excerpt || art.title,
          image: [coverImg],
          datePublished: art.created_at ? new Date(art.created_at).toISOString() : undefined,
          dateModified: art.updated_at ? new Date(art.updated_at).toISOString() : undefined,
          mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
          author: {
            '@type': 'Person',
            name: art.author_name || 'SAV AI Эксперт',
            jobTitle: art.author_role || 'Архитектор ИИ-систем'
          },
          publisher: orgRef
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Главная', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Блог SAV AI', item: `${baseUrl}/blog` },
            ...(art.category
              ? [{ '@type': 'ListItem', position: 3, name: art.category, item: `${baseUrl}/blog/category/${encodeURIComponent(art.category)}` }]
              : []),
            { '@type': 'ListItem', position: art.category ? 4 : 3, name: art.title, item: articleUrl }
          ]
        }
      ];

      if (faqEntries.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: faqEntries.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer }
          }))
        });
      }

      return {
        statusCode: 200,
        pageTitle: `${art.seo_title || art.title} — Блог SAV AI`,
        pageDescription: art.seo_description || art.excerpt || 'Экспертная статья об автоматизации бизнеса и внедрении ИИ-агентов.',
        pageKeywords: art.seo_keywords || '',
        ogType: 'article',
        ogImage: coverImg,
        publishedTime: art.created_at ? new Date(art.created_at).toISOString() : undefined,
        modifiedTime: art.updated_at ? new Date(art.updated_at).toISOString() : undefined,
        jsonLdGraph: graph,
        mainContent: `
          <main>
            <nav>
              <a href="/">Главная</a> / <a href="/blog">Блог SAV AI</a>
              ${art.category ? ` / <a href="/blog/category/${encodeURIComponent(art.category)}">${escapeHtml(art.category)}</a>` : ''}
            </nav>
            <article>
              <header>
                <h1>${escapeHtml(art.title)}</h1>
                <p><strong>Рубрика:</strong> ${escapeHtml(art.category || 'ИИ')} · <strong>Время чтения:</strong> ${art.read_time_minutes || 5} мин · <strong>Автор:</strong> ${escapeHtml(art.author_name || 'SAV AI Эксперт')}</p>
                ${art.excerpt ? `<p><em>${escapeHtml(art.excerpt)}</em></p>` : ''}
              </header>
              <section class="article-content">
                ${bodyHtml}
              </section>
              <footer>
                <p><a href="/calculator">Рассчитать окупаемость ИИ в онлайн-калькуляторе</a> | <a href="/marketplace">Перейти в маркетплейс ИИ-агентов</a></p>
              </footer>
            </article>
            ${
              related && related.length > 0
                ? `<section><h2>Читайте также</h2><ul>${related
                    .map(
                      (r: any) =>
                        `<li><a href="/blog/${encodeURIComponent(r.slug)}">${escapeHtml(r.title)}</a> — ${escapeHtml(r.excerpt || '')}</li>`
                    )
                    .join('')}</ul></section>`
                : ''
            }
          </main>
        `
      };
    }

    // Blog catalog `/blog`
    const articles = await query(
      `SELECT slug, title, category, excerpt, read_time_minutes, created_at FROM blog_articles WHERE is_published = TRUE ORDER BY created_at DESC LIMIT 100`
    ).catch(() => []);
    const categories = Array.from(new Set((articles || []).map((a: any) => a.category).filter(Boolean)));

    return {
      statusCode: 200,
      pageTitle: 'Блог SAV AI — Экспертные статьи, кейсы и инструкции по ИИ-автоматизации',
      pageDescription: 'Практические кейсы окупаемости ИИ-агентов, инструкции по подключению к CRM и готовые связки для отделов продаж.',
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'CollectionPage',
          '@id': `${baseUrl}/blog#webpage`,
          url: `${baseUrl}/blog`,
          name: 'Блог SAV AI',
          isPartOf: websiteRef
        },
        {
          '@type': 'ItemList',
          itemListElement: (articles || []).slice(0, 30).map((a: any, idx: number) => ({
            '@type': 'ListItem',
            position: idx + 1,
            url: `${baseUrl}/blog/${encodeURIComponent(a.slug)}`,
            name: a.title
          }))
        }
      ],
      mainContent: `
        <main>
          <h1>Блог SAV AI: искусственный интеллект для бизнеса</h1>
          <h2>Практические кейсы, регламенты и готовые связки</h2>
          <p>Все о внедрении ИИ-ассистентов, роботизации отделов продаж и сокращении расходов на персонал.</p>
          ${
            categories.length > 0
              ? `<nav><strong>Рубрики:</strong> ${categories
                  .map((c: any) => `<a href="/blog/category/${encodeURIComponent(c)}">${escapeHtml(c)}</a>`)
                  .join(' · ')}</nav>`
              : ''
          }
          <section>
            ${
              (articles || []).length > 0
                ? articles
                    .map(
                      (a: any) => `
                  <article>
                    <h3><a href="/blog/${encodeURIComponent(a.slug)}">${escapeHtml(a.title)}</a></h3>
                    <p><strong>Рубрика:</strong> ${escapeHtml(a.category || 'Автоматизация')} · ${a.read_time_minutes || 5} мин</p>
                    <p>${escapeHtml(a.excerpt || '')}</p>
                  </article>`
                    )
                    .join('')
                : '<p>Статьи публикуются регулярно.</p>'
            }
          </section>
        </main>
      `
    };
  }

  // 5. Marketplace Detail `/marketplace/:idOrSlug` or `/tproduct/:idOrSlug`
  if (cleanPath.startsWith('/marketplace/') || cleanPath.startsWith('/tproduct/')) {
    const rawSlug = cleanPath.replace(/^\/(marketplace|tproduct)\//, '').trim();
    const decodedSlug = decodeURIComponent(rawSlug).toLowerCase();

    let product: any = null;
    try {
      const direct = await query(
        `SELECT * FROM marketplace_products WHERE id = $1 OR tilda_uid = $1 OR sku = $1 OR url = $1 LIMIT 1`,
        [decodedSlug]
      ).catch(() => []);
      if (direct && direct.length > 0) {
        product = direct[0];
      } else {
        const all = await query(`SELECT * FROM marketplace_products LIMIT 500`).catch(() => []);
        product = (all || []).find(
          (p: any) =>
            slugifyProduct(p.name || '') === decodedSlug ||
            String(p.id).toLowerCase() === decodedSlug ||
            String(p.tilda_uid || '').toLowerCase() === decodedSlug
        );
      }
    } catch (_) {}

    if (!product) {
      return {
        statusCode: 404,
        pageTitle: 'Решение не найдено — Маркетплейс SAV AI',
        pageDescription: 'Запрашиваемое ИИ-решение отсутствует в каталоге.',
        noindex: true,
        jsonLdGraph: baseGraph,
        mainContent: `<main><h1>Решение не найдено</h1><p><a href="/marketplace">Перейти в каталог маркетплейса SAV AI</a></p></main>`
      };
    }

    const canonicalSlug = slugifyProduct(product.name || String(product.id));
    const productUrl = `${baseUrl}/marketplace/${encodeURIComponent(canonicalSlug)}`;
    const productImg = validImg(product.image_url);
    const shortDesc = stripHtmlTags(product.short_description || product.seo_descr || '');
    const fullDesc = stripHtmlTags(product.full_description || product.text_html || shortDesc);
    const priceNum = Number(product.price) > 0 ? Number(product.price) : 3600;

    return {
      statusCode: 200,
      pageTitle: product.seo_title || `${product.name} — Маркетплейс ИИ-решений SAV AI`,
      pageDescription: product.seo_descr || shortDesc || `${product.name} для автоматизации бизнеса от SAV AI.`,
      pageKeywords: product.seo_keywords || '',
      ogType: 'product',
      ogImage: productImg,
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'Product',
          name: product.name,
          description: shortDesc || product.name,
          image: [productImg],
          sku: product.sku || String(product.id),
          brand: { '@type': 'Brand', name: product.brand || 'SAV AI' },
          category: product.category || 'ИИ-агенты',
          offers: {
            '@type': 'Offer',
            url: productUrl,
            priceCurrency: 'RUB',
            price: String(priceNum),
            availability: 'https://schema.org/InStock',
            seller: orgRef
          }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Главная', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: 'Маркетплейс', item: `${baseUrl}/marketplace` },
            { '@type': 'ListItem', position: 3, name: product.name, item: productUrl }
          ]
        }
      ],
      mainContent: `
        <main>
          <nav><a href="/">Главная</a> / <a href="/marketplace">Маркетплейс ИИ-решений</a> / <span>${escapeHtml(product.name)}</span></nav>
          <article>
            <h1>${escapeHtml(product.name)}</h1>
            <p><strong>Категория:</strong> ${escapeHtml(product.category || 'Автоматизация')} · <strong>Стоимость:</strong> от ${priceNum.toLocaleString('ru-RU')} ₽/мес</p>
            ${product.image_url ? `<figure><img src="${escapeHtml(productImg)}" alt="${escapeHtml(product.name)}" /></figure>` : ''}
            <p>${escapeHtml(shortDesc)}</p>
            ${fullDesc && fullDesc !== shortDesc ? `<section><h2>Описание и возможности</h2><p>${escapeHtml(fullDesc.slice(0, 4000))}</p></section>` : ''}
            <section>
              <h2>Доступные тарифы внедрения</h2>
              <ul>
                <li>Тариф «Лайт» — от 3 600 ₽/мес (разработка под ключ 18 000 ₽)</li>
                <li>Тариф «Эконом» — от 7 200 ₽/мес (разработка под ключ 36 000 ₽)</li>
                <li>Тариф «Стандарт» — от 14 400 ₽/мес (разработка под ключ 72 000 ₽)</li>
                <li>Тариф «Премиум» — от 28 800 ₽/мес (разработка под ключ 144 000 ₽)</li>
                <li>Тариф «VIP» — от 57 600 ₽/мес (разработка под ключ 288 000 ₽)</li>
              </ul>
            </section>
            <p><a href="/experts">Подобрать эксперта для внедрения</a> | <a href="/calculator">Рассчитать индивидуальную смету</a></p>
          </article>
        </main>
      `
    };
  }

  // 6. Marketplace Index `/marketplace`
  if (cleanPath === '/marketplace') {
    const products = await query(
      `SELECT id, tilda_uid, name, category, niche, price, period, short_description, image_url FROM marketplace_products ORDER BY is_popular DESC NULLS LAST, sales_count DESC NULLS LAST LIMIT 100`
    ).catch(() => []);

    return {
      statusCode: 200,
      pageTitle: 'Маркетплейс ИИ-агентов и готовых решений автоматизации — SAV AI',
      pageDescription: 'Каталог из 200+ автономных ИИ-сотрудников: голосовые роботы, нейро-продавцы, умные воронки и CRM-интеграции для любой ниши.',
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'CollectionPage',
          url: `${baseUrl}/marketplace`,
          name: 'Маркетплейс готовых ИИ-решений SAV AI',
          isPartOf: websiteRef
        },
        {
          '@type': 'ItemList',
          itemListElement: (products || []).slice(0, 30).map((p: any, idx: number) => ({
            '@type': 'ListItem',
            position: idx + 1,
            url: `${baseUrl}/marketplace/${encodeURIComponent(slugifyProduct(p.name || String(p.id)))}`,
            name: p.name
          }))
        }
      ],
      mainContent: `
        <main>
          <h1>Маркетплейс готовых ИИ-решений SAV AI</h1>
          <h2>Каталог отраслевых ИИ-консультантов и нейро-сотрудников</h2>
          <p>Выберите готового ИИ-ассистента для отдела продаж, поддержки клиентов, HR и маркетинга с интеграцией в Telegram, WhatsApp, amoCRM и Битрикс24.</p>
          <section>
            ${
              (products || []).length > 0
                ? products
                    .map((p: any) => {
                      const slug = slugifyProduct(p.name || String(p.id));
                      const priceLabel = Number(p.price) > 0 ? `от ${Number(p.price).toLocaleString('ru-RU')} ₽/${p.period || 'мес'}` : 'По запросу';
                      return `
                      <article>
                        <h3><a href="/marketplace/${encodeURIComponent(slug)}">${escapeHtml(p.name)}</a></h3>
                        <p><strong>Категория:</strong> ${escapeHtml(p.category || 'Автоматизация')} · <strong>Стоимость:</strong> ${escapeHtml(priceLabel)}</p>
                        <p>${escapeHtml(stripHtmlTags(p.short_description || 'Интеллектуальное решение для роботизации рабочих процессов.'))}</p>
                      </article>`;
                    })
                    .join('')
                : '<p>Каталог доступных ИИ-решений обновляется в режиме реального времени.</p>'
            }
          </section>
        </main>
      `
    };
  }

  // 7. Calculator `/calculator*`
  if (cleanPath === '/calculator' || cleanPath.startsWith('/calculator/')) {
    return {
      statusCode: 200,
      pageTitle: 'Онлайн-калькулятор окупаемости и сметы ИИ-сотрудников — SAV AI',
      pageDescription: 'Рассчитайте экономию ФОТ и смету внедрения ИИ-агента для 228 городов России. Генерация ТЗ и коммерческого предложения в PDF онлайн.',
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'WebApplication',
          name: 'Калькулятор окупаемости SAV AI',
          url: `${baseUrl}/calculator`,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'All',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' }
        },
        {
          '@type': 'HowTo',
          name: 'Как рассчитать окупаемость внедрения ИИ-агента',
          step: [
            { '@type': 'HowToStep', name: 'Укажите город и отдел', text: 'Выберите один из 228 городов РФ и автоматизируемый отдел.' },
            { '@type': 'HowToStep', name: 'Загрузите или надиктуйте ТЗ', text: 'Опишите бизнес-процессы текстом, голосом или прикрепите файл.' },
            { '@type': 'HowToStep', name: 'Получите смету и PDF КП', text: 'Сравните тарифы и скачайте готовое коммерческое предложение.' }
          ]
        }
      ],
      mainContent: `
        <main>
          <h1>Онлайн-калькулятор окупаемости ИИ-агентов SAV AI</h1>
          <h2>Точный расчет сметы, экономии ФОТ и генерация ТЗ для 228 городов РФ</h2>
          <p>Калькулятор учитывает среднюю зарплату по городам России, сложность отдела, количество сотрудников и формирует детализированное коммерческое предложение в PDF.</p>
          <ul>
            <li>Распознавание голоса и прикрепленных документов ТЗ (PDF, DOCX, Google Docs)</li>
            <li>Автоматический расчет экономии ФОТ за месяц и год</li>
            <li>Подбор тарифа (Лайт, Эконом, Стандарт, Премиум, VIP)</li>
          </ul>
          <p><a href="/experts">Подобрать эксперта SAV AI</a> | <a href="/marketplace">Смотреть готовые решения</a></p>
        </main>
      `
    };
  }

  // 8. Experts `/experts`
  if (cleanPath === '/experts') {
    const experts = await query(
      `SELECT id, pseudonym, greeting, description, spheres, cases FROM sav_experts WHERE status = 'active' OR status IS NULL LIMIT 40`
    ).catch(() => []);

    return {
      statusCode: 200,
      pageTitle: 'Реестр сертифицированных экспертов и архитекторов ИИ — SAV AI',
      pageDescription: 'Выберите персонального архитектора ИИ и куратора внедрения для автоматизации вашего бизнеса под ключ.',
      jsonLdGraph: [
        ...baseGraph,
        {
          '@type': 'ItemList',
          name: 'Сертифицированные эксперты SAV AI',
          itemListElement: (experts || []).slice(0, 20).map((e: any, idx: number) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${e.greeting ? `${e.greeting} ` : ''}${e.pseudonym || 'Эксперт SAV AI'}`
          }))
        }
      ],
      mainContent: `
        <main>
          <h1>Реестр сертифицированных экспертов SAV AI</h1>
          <h2>Архитекторы ИИ и кураторы проектов автоматизации под ключ</h2>
          <p>Персональное сопровождение от бесплатного аудита бизнес-процессов до обучения нейросетей и интеграции с CRM.</p>
          <section>
            ${(experts || [])
              .map(
                (e: any) => `
              <article>
                <h3>${escapeHtml(`${e.greeting ? `${e.greeting} ` : ''}${e.pseudonym || ''}`)}</h3>
                ${e.spheres ? `<p><strong>Сферы:</strong> ${escapeHtml(e.spheres)}</p>` : ''}
                ${e.description ? `<p>${escapeHtml(stripHtmlTags(e.description).slice(0, 350))}</p>` : ''}
              </article>`
              )
              .join('')}
          </section>
        </main>
      `
    };
  }

  // 9. AI Seller Plans & Pages
  if (cleanPath.startsWith('/ai-seller')) {
    return {
      statusCode: 200,
      pageTitle: 'Тарифы ИИ-продавца SAV AI — Лайт, Эконом, Стандарт, Премиум, VIP',
      pageDescription: 'Сравнение тарифов автономного ИИ-продавца: абонентская плата от 3 600 ₽/мес или разработка под ключ с интеграцией CRM.',
      jsonLdGraph: baseGraph,
      mainContent: `
        <main>
          <h1>Тарифы ИИ-продавца SAV AI</h1>
          <p>Подберите оптимальную комплектацию цифрового продавца для вашего бизнеса: от 3 600 ₽/мес или под ключ с интеграцией amoCRM, Битрикс24, Telegram и WhatsApp.</p>
          <p><a href="/calculator">Рассчитать индивидуальный тариф</a> | <a href="/marketplace">Маркетплейс решений</a></p>
        </main>
      `
    };
  }

  // 10. Partner / Greenland pages
  if (
    cleanPath === '/partner' ||
    cleanPath.startsWith('/partner/') ||
    cleanPath === '/greenland' ||
    cleanPath.startsWith('/greenland/') ||
    cleanPath === '/immigration' ||
    cleanPath === '/constitution'
  ) {
    return {
      statusCode: 200,
      pageTitle: 'Партнерская экосистема ИИ-Гренландия — SAV AI',
      pageDescription: 'Станьте партнером SAV AI: комиссия от 10% до 50%, готовые инструменты продаж ИИ-агентов, база знаний и статус резидента.',
      jsonLdGraph: baseGraph,
      mainContent: `
        <main>
          <h1>Партнерская экосистема SAV AI — ИИ-Гренландия</h1>
          <h2>Зарабатывайте на внедрении искусственного интеллекта для бизнеса</h2>
          <p>Высокие комиссионные выплаты от 10% до 50%, закрытое сообщество интеграторов, доступ к базе знаний и корпоративным лидам.</p>
          <p><a href="/marketplace">Маркетплейс ИИ</a> | <a href="/calculator">Калькулятор</a> | <a href="/blog">Блог SAV AI</a></p>
        </main>
      `
    };
  }

  // 10.5 Commercial SEO Clusters `/solutions`, `/solutions/:industry`, `/solutions/:industry/:city`
  if (cleanPath === '/solutions' || cleanPath.startsWith('/solutions/')) {
    const parts = cleanPath.replace(/^\/solutions\/?/, '').split('/').filter(Boolean);
    if (parts.length === 0) {
      const hub = renderSolutionsHubHtml(baseUrl, siteName);
      return {
        ...hub,
        jsonLdGraph: [...baseGraph, ...hub.jsonLdGraph]
      };
    }
    const [indSlug, citySlug] = parts;
    const resolved = await resolveSeoClusterData(indSlug, citySlug);
    if (resolved) {
      const clusterRendered = renderClusterPageHtml(resolved, Boolean(citySlug), baseUrl);
      return {
        ...clusterRendered,
        jsonLdGraph: [...baseGraph, ...clusterRendered.jsonLdGraph]
      };
    }
  }

  // 11. Real HTTP 404 for unknown routes (prevents Soft-404 indexing)
  return {
    statusCode: 404,
    pageTitle: `Страница не найдена (404) — ${siteName}`,
    pageDescription: 'Запрашиваемая страница не найдена.',
    noindex: true,
    jsonLdGraph: baseGraph,
    mainContent: `
      <main>
        <h1>Страница не найдена (404)</h1>
        <p>Запрошенный адрес отсутствует. Перейдите в один из основных разделов:</p>
        <ul>
          <li><a href="/">Главная SAV AI</a></li>
          <li><a href="/marketplace">Маркетплейс ИИ-решений</a></li>
          <li><a href="/blog">Блог и база знаний</a></li>
          <li><a href="/calculator">Онлайн-калькулятор окупаемости</a></li>
        </ul>
      </main>
    `
  };
}

const STATIC_SPA_PATHS = new Set([
  '/',
  '/marketplace',
  '/gallery',
  '/admin/gallery',
  '/blog',
  '/solutions',
  '/profile',
  '/ai-seller',
  '/ai-seller/result',
  '/ai-seller/plans',
  '/calculator',
  '/calculator/step1',
  '/calculator/step2',
  '/calculator/step3',
  '/calculator/step4',
  '/calculator/step5',
  '/calculator/step6',
  '/calculator/step7',
  '/calculator/step8',
  '/experts',
  '/experts/history',
  '/system-admin',
  '/greenland',
  '/partner',
  '/immigration',
  '/constitution'
]);

const STATIC_SPA_PREFIXES = [
  '/admin/',
  '/system-admin/',
  '/ai-seller/plan/',
  '/greenland/',
  '/partner/',
  '/profile/'
];

/**
 * Resolves exact HTTP status code (200 vs 404) for any SPA route so Yandex Webmaster
 * and search bots never receive a Soft-404 (200 OK) on nonexistent URLs.
 */
export async function resolveSpaRouteStatus(urlPath: string): Promise<number> {
  const cleanPath = (urlPath || '/').split('?')[0].replace(/\/+$/, '') || '/';

  if (STATIC_SPA_PATHS.has(cleanPath)) return 200;
  if (STATIC_SPA_PREFIXES.some((prefix) => cleanPath.startsWith(prefix))) return 200;

  if (cleanPath.startsWith('/solutions/')) {
    const parts = cleanPath.replace(/^\/solutions\/?/, '').split('/').filter(Boolean);
    if (parts.length >= 1 && parts.length <= 2) {
      const resolved = await resolveSeoClusterData(parts[0], parts[1]);
      return resolved ? 200 : 404;
    }
    return 404;
  }

  if (cleanPath.startsWith('/blog/category/')) {
    const rawCat = cleanPath.replace('/blog/category/', '').trim();
    if (!rawCat) return 404;
    const decodedCat = decodeURIComponent(rawCat);
    const rows = await query(
      `SELECT 1 FROM blog_articles WHERE is_published = TRUE AND LOWER(category) = LOWER($1) LIMIT 1`,
      [decodedCat]
    ).catch(() => null);
    return rows === null ? 200 : rows.length > 0 ? 200 : 404;
  }

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.replace(/^\/blog\//, '')).trim();
    if (!slug) return 404;
    const rows = await query(
      `SELECT 1 FROM blog_articles WHERE (slug = $1 OR id = $1) AND is_published = TRUE LIMIT 1`,
      [slug]
    ).catch(() => null);
    return rows === null ? 200 : rows.length > 0 ? 200 : 404;
  }

  if (cleanPath.startsWith('/marketplace/') || cleanPath.startsWith('/tproduct/')) {
    const rawSlug = cleanPath.replace(/^\/(marketplace|tproduct)\//, '').trim();
    if (!rawSlug) return 404;
    const decodedSlug = decodeURIComponent(rawSlug).toLowerCase();
    const direct = await query(
      `SELECT 1 FROM marketplace_products WHERE id = $1 OR tilda_uid = $1 OR sku = $1 OR url = $1 LIMIT 1`,
      [decodedSlug]
    ).catch(() => null);
    if (direct === null) return 200;
    if (direct.length > 0) return 200;

    const all = await query(`SELECT id, tilda_uid, name FROM marketplace_products LIMIT 500`).catch(() => null);
    if (all === null) return 200;
    const matched = all.some(
      (p: any) =>
        slugifyProduct(p.name || '') === decodedSlug ||
        String(p.id).toLowerCase() === decodedSlug ||
        String(p.tilda_uid || '').toLowerCase() === decodedSlug
    );
    return matched ? 200 : 404;
  }

  return 404;
}
