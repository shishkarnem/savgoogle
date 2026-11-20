import { query } from '../../db/database';
import { escapeHtml, slugifyProduct } from './seoHelpers';
import {
  SEO_50_INDUSTRIES,
  SeoIndustryCluster,
  computeClusterPrices,
  findIndustryBySlugOrId
} from './seoCatalog50';

export type { SeoIndustryCluster };
export const SEO_INDUSTRY_CLUSTERS: SeoIndustryCluster[] = SEO_50_INDUSTRIES;

let cachedIndustries: SeoIndustryCluster[] | null = null;
let cachedAt = 0;

export async function getIndustriesWithLiveDbPrices(): Promise<SeoIndustryCluster[]> {
  if (cachedIndustries && Date.now() - cachedAt < 5 * 60 * 1000) {
    return cachedIndustries;
  }

  try {
    const [coeffRows, productRows] = await Promise.all([
      query<{ option_name: string; indicator: string; coefficient: number }>(
        `SELECT option_name, indicator, coefficient FROM sav_price_coefficients`
      ).catch(() => []),
      query<{ category: string; price: number }>(
        `SELECT category, price FROM marketplace_products WHERE price > 0`
      ).catch(() => [])
    ]);

    const coeffMap: Record<string, number> = {};
    for (const row of coeffRows || []) {
      if (row?.option_name && row?.indicator && Number(row.coefficient) > 0) {
        coeffMap[`${row.option_name}:${row.indicator}`] = Number(row.coefficient);
      }
    }

    const catPrices: Record<string, number[]> = {};
    for (const p of productRows || []) {
      if (p?.category && Number(p.price) > 0) {
        if (!catPrices[p.category]) catPrices[p.category] = [];
        catPrices[p.category].push(Number(p.price));
      }
    }

    const enriched = SEO_50_INDUSTRIES.map((ind) => {
      const sphereName = ind.marketplaceCategory.replace(/^SAV\s+/i, '');
      const computed = computeClusterPrices(sphereName, ind.direction, ind.segment, coeffMap);

      // Cross-verify against actual prices stored in marketplace_products for this category
      const dbCatPrices = catPrices[ind.marketplaceCategory];
      let monthlyPrice = computed.monthlyPrice;
      if (Array.isArray(dbCatPrices) && dbCatPrices.length > 0) {
        const sortedUnique = Array.from(new Set(dbCatPrices)).sort((a, b) => a - b);
        // Pick exact match from DB prices if present, otherwise closest real DB price
        const exactMatch = sortedUnique.find((p) => p === computed.monthlyPrice);
        if (exactMatch) {
          monthlyPrice = exactMatch;
        } else {
          monthlyPrice = sortedUnique.reduce((prev, curr) =>
            Math.abs(curr - computed.monthlyPrice) < Math.abs(prev - computed.monthlyPrice) ? curr : prev
          );
        }
      }
      const monthlyRatio = coeffMap['Оплата:Ежемесячно'] || 0.2;
      const devPrice = Math.round((monthlyPrice / monthlyRatio) / 100) * 100;

      return {
        ...ind,
        monthlyPrice,
        devPrice
      };
    });

    cachedIndustries = enriched;
    cachedAt = Date.now();
    return enriched;
  } catch {
    return SEO_50_INDUSTRIES;
  }
}

export interface ResolvedCityEntry {
  name: string;
  slug: string;
  avgSalary: number;
}

export interface ResolvedSeoClusterPayload {
  industry: SeoIndustryCluster;
  city: {
    name: string;
    slug: string;
    avgSalary: number;
    calculatedDeptSalary: number;
  };
  monthlySaving: number;
  annualSaving: number;
  allCitiesSample: ResolvedCityEntry[];
}

const DEFAULT_TOP_CITY_SLUGS: ResolvedCityEntry[] = [
  { name: 'Москва', slug: 'moskva', avgSalary: 145000 },
  { name: 'Санкт-Петербург', slug: 'sankt-peterburg', avgSalary: 108000 },
  { name: 'Екатеринбург', slug: 'ekaterinburg', avgSalary: 84251 },
  { name: 'Казань', slug: 'kazan', avgSalary: 78000 },
  { name: 'Новосибирск', slug: 'novosibirsk', avgSalary: 80000 },
  { name: 'Нижний Новгород', slug: 'nizhniy-novgorod', avgSalary: 75000 },
  { name: 'Краснодар', slug: 'krasnodar', avgSalary: 74000 },
  { name: 'Самара', slug: 'samara', avgSalary: 72000 },
  { name: 'Челябинск', slug: 'chelyabinsk', avgSalary: 71000 },
  { name: 'Ростов-на-Дону', slug: 'rostov-na-donu', avgSalary: 73000 },
  { name: 'Уфа', slug: 'ufa', avgSalary: 70000 },
  { name: 'Красноярск', slug: 'krasnoyarsk', avgSalary: 79000 }
];

export async function getAllNormalizedCities(): Promise<ResolvedCityEntry[]> {
  let cities: Array<{ name: string; avg_salary: number }> = [];
  try {
    cities = await query<{ name: string; avg_salary: number }>(
      `SELECT name, COALESCE(avg_salary, 65000) AS avg_salary FROM sav_cities ORDER BY name ASC`
    );
  } catch {
    cities = [];
  }

  if (!cities || cities.length === 0) {
    return DEFAULT_TOP_CITY_SLUGS;
  }

  const seenSlugs = new Set<string>();
  const result: ResolvedCityEntry[] = [];
  for (const c of cities) {
    const cleanName = String(c.name || '').trim();
    if (!cleanName) continue;
    const slug = slugifyProduct(cleanName);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    result.push({
      name: cleanName,
      slug,
      avgSalary: Number(c.avg_salary) || 65000
    });
  }
  return result.length > 0 ? result : DEFAULT_TOP_CITY_SLUGS;
}

export async function resolveSeoClusterData(
  industrySlug?: string,
  citySlug?: string
): Promise<ResolvedSeoClusterPayload | null> {
  const baseIndustry = findIndustryBySlugOrId(industrySlug);
  if (!baseIndustry) return null;

  const liveIndustries = await getIndustriesWithLiveDbPrices();
  const industry = liveIndustries.find((x) => x.slug === baseIndustry.slug) || baseIndustry;

  const normalizedCities = await getAllNormalizedCities();
  const cleanCitySlug = String(citySlug || '').trim().toLowerCase();

  const matchedCity = cleanCitySlug
    ? normalizedCities.find((c) => c.slug === cleanCitySlug || c.name.toLowerCase() === cleanCitySlug)
    : normalizedCities.find((c) => c.slug === 'moskva') || normalizedCities[0];

  if (cleanCitySlug && !matchedCity) {
    return null;
  }

  const targetCity = matchedCity || DEFAULT_TOP_CITY_SLUGS[0];
  const calculatedDeptSalary = Math.round((targetCity.avgSalary * industry.deptCoeff) / 500) * 500;
  const monthlySaving = Math.max(0, calculatedDeptSalary * industry.defaultEmployees - industry.monthlyPrice);
  const annualSaving = monthlySaving * 12;

  return {
    industry,
    city: {
      name: targetCity.name,
      slug: targetCity.slug,
      avgSalary: targetCity.avgSalary,
      calculatedDeptSalary
    },
    monthlySaving,
    annualSaving,
    allCitiesSample: normalizedCities
  };
}

export function getClusterSitemapPaths(): string[] {
  const paths: string[] = ['/solutions'];
  for (const ind of SEO_50_INDUSTRIES) {
    paths.push(`/solutions/${ind.slug}`);
    for (const c of DEFAULT_TOP_CITY_SLUGS.slice(0, 6)) {
      paths.push(`/solutions/${ind.slug}/${c.slug}`);
    }
  }
  return paths;
}

export function renderSolutionsHubHtml(baseUrl: string, siteName: string): {
  statusCode: number;
  pageTitle: string;
  pageDescription: string;
  jsonLdGraph: any[];
  mainContent: string;
} {
  return {
    statusCode: 200,
    pageTitle: `ИИ-продавцы по 50 отраслям и 228 городам РФ — ${siteName}`,
    pageDescription:
      'Готовые отраслевые решения SAV AI для 50 направлений бизнеса с реальными тарифами маркетплейса и расчётом окупаемости в 228 городах России.',
    jsonLdGraph: [
      {
        '@type': 'CollectionPage',
        name: 'Отраслевые и региональные ИИ-решения SAV AI (50 отраслей, 228 городов)',
        url: `${baseUrl}/solutions`
      }
    ],
    mainContent: `
      <main>
        <h1>ИИ-продавцы и нейро-сотрудники по 50 отраслям и 228 городам</h1>
        <p>Выберите вашу сферу бизнеса и город, чтобы увидеть точную стоимость внедрения, подписку и готовое техническое задание на запуск ИИ под ключ.</p>
        <section>
          ${SEO_50_INDUSTRIES.map((c) => `
            <article>
              <h2><a href="/solutions/${c.slug}">${escapeHtml(c.title)}</a></h2>
              <p>${escapeHtml(c.marketplaceCategory)} · ${escapeHtml(c.direction)} · ${escapeHtml(c.segment)}</p>
              <p>${escapeHtml(c.summary)}</p>
              <p>Разработка под ключ: от ${c.devPrice.toLocaleString('ru-RU')} ₽ разово · Подписка: от ${c.monthlyPrice.toLocaleString('ru-RU')} ₽/мес · Окупаемость: ${c.paybackDays} дней</p>
              <p>${DEFAULT_TOP_CITY_SLUGS.slice(0, 6).map((city) => `<a href="/solutions/${c.slug}/${city.slug}">${escapeHtml(city.name)}</a>`).join(' · ')}</p>
            </article>
          `).join('')}
        </section>
      </main>
    `
  };
}

export function renderClusterPageHtml(
  data: ResolvedSeoClusterPayload,
  hasExplicitCity: boolean,
  baseUrl: string
) {
  const { industry, city, allCitiesSample } = data;
  const locationPhrase = hasExplicitCity ? ` в г. ${city.name}` : ' в России и СНГ';
  const pageTitle = `${industry.title}${locationPhrase} — стоимость и окупаемость SAV AI`;
  const pageDescription = `${industry.summary} Разработка под ключ от ${industry.devPrice.toLocaleString('ru-RU')} ₽ разово, подписка от ${industry.monthlyPrice.toLocaleString('ru-RU')} ₽/мес. Запуск 24/7.`;
  const pageUrl = hasExplicitCity
    ? `${baseUrl}/solutions/${industry.slug}/${city.slug}`
    : `${baseUrl}/solutions/${industry.slug}`;

  return {
    statusCode: 200,
    pageTitle,
    pageDescription,
    pageKeywords: `${industry.title}, ИИ продавец ${city.name}, автоматизация ${industry.shortLabel}, нейро сотрудник ${city.name}`,
    jsonLdGraph: [
      {
        '@type': 'Service',
        name: `${industry.title}${locationPhrase}`,
        provider: { '@id': `${baseUrl}/#organization` },
        areaServed: hasExplicitCity ? city.name : 'Россия и СНГ',
        description: pageDescription,
        offers: {
          '@type': 'Offer',
          price: String(industry.monthlyPrice),
          priceCurrency: 'RUB',
          url: pageUrl
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Главная', item: baseUrl },
          { '@type': 'ListItem', position: 2, name: 'Отраслевые решения', item: `${baseUrl}/solutions` },
          { '@type': 'ListItem', position: 3, name: industry.shortLabel, item: `${baseUrl}/solutions/${industry.slug}` },
          ...(hasExplicitCity
            ? [{ '@type': 'ListItem', position: 4, name: city.name, item: pageUrl }]
            : [])
        ]
      },
      {
        '@type': 'FAQPage',
        mainEntity: industry.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
      }
    ],
    mainContent: `
      <main>
        <h1>${escapeHtml(industry.h1Prefix)}${escapeHtml(locationPhrase)}</h1>
        <p>${escapeHtml(industry.summary)}</p>
        <section>
          <h2>Стоимость внедрения и окупаемость (${escapeHtml(industry.department)}, ${escapeHtml(city.name)})</h2>
          <ul>
            <li>Разработка под ключ: от ${industry.devPrice.toLocaleString('ru-RU')} ₽ разово</li>
            <li>Абонентская плата: от ${industry.monthlyPrice.toLocaleString('ru-RU')} ₽/мес</li>
            <li>Средняя зарплата 1 сотрудника (${escapeHtml(city.name)}): ${city.calculatedDeptSalary.toLocaleString('ru-RU')} ₽/мес · Окупаемость: ${industry.paybackDays} дней</li>
            <li>Скорость первого ответа: ${escapeHtml(industry.responseTimeAfter)} · Ожидаемый эффект: ${escapeHtml(industry.conversionLift)}</li>
          </ul>
          <p><a href="/calculator">Рассчитать точную смету в калькуляторе</a> · <a href="/#live-sandbox">Протестировать ИИ-продавца онлайн</a></p>
        </section>
        <section>
          <h2>Ключевые задачи автоматизации</h2>
          <ul>${industry.tasks.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
        </section>
        <section>
          <h2>Решения в городах присутствия (${allCitiesSample.length})</h2>
          <p>${allCitiesSample.slice(0, 24).map((c) => `<a href="/solutions/${industry.slug}/${c.slug}">${escapeHtml(c.name)}</a>`).join(' · ')}</p>
        </section>
        <section>
          <h2>Частые вопросы</h2>
          ${industry.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}
        </section>
      </main>
    `
  };
}
