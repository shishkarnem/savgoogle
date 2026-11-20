import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Calculator, MapPin, CheckCircle2, Layers, Bot, Search } from 'lucide-react';
import Header from '@/components/Header';
import GlobalFooter from '@/components/GlobalFooter';
import RealisticSmokeBackdrop from '@/components/RealisticSmokeBackdrop';
import PageSeo, { buildBreadcrumbJsonLd, getCanonicalOrigin } from '@/components/common/PageSeo';
import { trackRetargetingEvent } from '@/lib/retargetingTracker';
import SolutionsFilterBar, {
  ClusterIndustryItem,
  ClusterCityItem,
  SolutionsSortMode
} from '@/components/landing/SolutionsFilterBar';

interface ResolvedClusterData {
  industry: ClusterIndustryItem;
  city: {
    name: string;
    slug: string;
    avgSalary: number;
    calculatedDeptSalary: number;
  };
  monthlySaving: number;
  annualSaving: number;
  allCitiesSample: Array<{ name: string; slug: string; avgSalary: number }>;
}

const SPHERE_COEFF_MAP: Record<string, number> = {
  'Досуг': 0.8,
  'Реклама': 0.8,
  'Здоровье': 0.9,
  'Торговля': 0.9,
  'Образование': 1.0,
  'Другое': 1.0,
  'Производство': 1.1,
  'Технологии': 1.1,
  'Строительство': 1.2,
  'Транспорт': 1.2
};

function getIndustryPricing(ind: ClusterIndustryItem): { monthlyPrice: number; devPrice: number } {
  if (ind.monthlyPrice && ind.devPrice) {
    return { monthlyPrice: ind.monthlyPrice, devPrice: ind.devPrice };
  }
  const sphere = ind.marketplaceCategory.replace(/^SAV\s+/i, '');
  const sc = SPHERE_COEFF_MAP[sphere] ?? 1.0;
  const dc = ind.direction === 'Услуги' ? 0.8 : 1.0;
  const segc = ind.segment === 'B2B' ? 1.0 : 0.8;
  const devPrice = Math.round((25000 * sc * dc * segc) / 100) * 100;
  const monthlyPrice = Math.round((devPrice * 0.2) / 10) * 10;
  return { monthlyPrice, devPrice };
}

export const SolutionsClusterPage: React.FC = () => {
  const { industrySlug, citySlug } = useParams<{ industrySlug?: string; citySlug?: string }>();
  const navigate = useNavigate();

  const [hubIndustries, setHubIndustries] = useState<ClusterIndustryItem[]>([]);
  const [hubCities, setHubCities] = useState<ClusterCityItem[]>([]);
  const [clusterData, setClusterData] = useState<ResolvedClusterData | null>(null);
  const [loading, setLoading] = useState(true);

  // Hub filters state (same as Marketplace)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedDirections, setSelectedDirections] = useState<string[]>([]);
  const [selectedSegments, setSelectedSegments] = useState<string[]>([]);
  const [selectedCitySlug, setSelectedCitySlug] = useState<string>('moskva');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SolutionsSortMode>('default');
  const [cityFilterQuery, setCityFilterQuery] = useState<string>('');

  useEffect(() => {
    let active = true;
    setLoading(true);

    if (!industrySlug) {
      fetch('/api/v1/ai/seo-clusters')
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          setHubIndustries(json.industries || []);
          const allC: ClusterCityItem[] = json.allCities || json.topCities || [];
          setHubCities(allC);
          if (allC.length > 0 && !allC.some((c) => c.slug === 'moskva')) {
            setSelectedCitySlug(allC[0].slug);
          }
        })
        .catch(() => {})
        .finally(() => active && setLoading(false));

      trackRetargetingEvent('view_solutions_hub', { pagePath: '/solutions' });
    } else {
      const endpoint = citySlug
        ? `/api/v1/ai/seo-cluster/${encodeURIComponent(industrySlug)}/${encodeURIComponent(citySlug)}`
        : `/api/v1/ai/seo-cluster/${encodeURIComponent(industrySlug)}`;

      fetch(endpoint)
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          if (json.success && json.data) {
            setClusterData(json.data);
            trackRetargetingEvent('view_seo_cluster', {
              pagePath: window.location.pathname,
              clusterSlug: json.data.industry.slug,
              city: json.data.city.name,
              niche: json.data.industry.shortLabel
            });
          } else {
            setClusterData(null);
          }
        })
        .catch(() => active && setClusterData(null))
        .finally(() => active && setLoading(false));
    }

    return () => {
      active = false;
    };
  }, [industrySlug, citySlug]);

  const activeHubCity = useMemo(
    () => hubCities.find((c) => c.slug === selectedCitySlug) || hubCities[0] || { name: 'Москва', slug: 'moskva', avg_salary: 145000 },
    [hubCities, selectedCitySlug]
  );

  const filteredHubIndustries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return hubIndustries
      .filter((ind) => {
        const matchCat =
          selectedCategories.length === 0 || selectedCategories.includes(ind.marketplaceCategory);
        const matchDir =
          selectedDirections.length === 0 || selectedDirections.includes(ind.direction);
        const matchSeg =
          selectedSegments.length === 0 || selectedSegments.some((s) => ind.segment.includes(s));
        const matchSearch =
          !q ||
          ind.shortLabel.toLowerCase().includes(q) ||
          ind.title.toLowerCase().includes(q) ||
          ind.summary.toLowerCase().includes(q);
        return matchCat && matchDir && matchSeg && matchSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') {
          return getIndustryPricing(a).monthlyPrice - getIndustryPricing(b).monthlyPrice;
        }
        if (sortBy === 'price-desc') {
          return getIndustryPricing(b).monthlyPrice - getIndustryPricing(a).monthlyPrice;
        }
        if (sortBy === 'payback-asc') return a.paybackDays - b.paybackDays;
        if (sortBy === 'name-asc') return a.shortLabel.localeCompare(b.shortLabel, 'ru');
        if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      });
  }, [
    hubIndustries,
    selectedCategories,
    selectedDirections,
    selectedSegments,
    searchQuery,
    sortBy,
    activeHubCity
  ]);

  const handleLaunchClusterCalculator = (data: ResolvedClusterData) => {
    const tz = `${data.industry.tzTemplate}\n\nГород: ${data.city.name}. Подразделение: ${data.industry.department} (${data.industry.defaultEmployees} чел., средняя зарплата ${data.city.calculatedDeptSalary.toLocaleString('ru-RU')} ₽/мес).`;

    sessionStorage.setItem('sav-calculator-tz', tz);
    sessionStorage.setItem('sav-calculator-dictation', tz);
    sessionStorage.setItem('sav-business-description', tz);
    localStorage.setItem('sav_calculator_tz', tz);
    localStorage.setItem('sav_calculator_tz_updated_at', String(Date.now()));
    sessionStorage.setItem('sav-company-name', data.industry.shortLabel);
    localStorage.setItem('sav_company_name', data.industry.shortLabel);

    const calcState = {
      company: data.industry.shortLabel,
      product: data.industry.title,
      city: data.city.name,
      department: data.industry.department,
      employeeCount: String(data.industry.defaultEmployees),
      averageSalary: String(data.city.calculatedDeptSalary),
      avgSalary: data.city.avgSalary,
      maintenance: 'Да',
      functionality: tz,
      comment: data.industry.summary
    };
    const serialized = JSON.stringify(calcState);
    sessionStorage.setItem('sav-calculator-data', serialized);
    localStorage.setItem('sav_calculator_data', serialized);
    localStorage.setItem('sav_calculator_data_updated_at', String(Date.now()));

    trackRetargetingEvent('cluster_to_calculator', {
      clusterSlug: data.industry.slug,
      city: data.city.name,
      niche: data.industry.shortLabel
    });

    navigate('/calculator');
  };

  const origin = getCanonicalOrigin();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center p-3 md:p-6">
        <Header />
        <main className="w-full max-w-5xl flex-grow flex items-center justify-center">
          <div className="rounded-3xl bg-black/45 backdrop-blur-2xl border border-amber-400/35 px-6 py-5 text-base text-amber-100">
            Загрузка отраслевого расчёта окупаемости...
          </div>
        </main>
        <GlobalFooter />
      </div>
    );
  }

  // Hub page `/solutions` with 50 industries and 228 cities
  if (!industrySlug || !clusterData) {
    return (
      <div className="min-h-screen flex flex-col items-center p-3 md:p-6">
        <PageSeo
          title="ИИ-продавцы по 50 отраслям и 228 городам РФ — расчёт окупаемости SAV AI"
          description="Выберите любую из 50 отраслей бизнеса и 228 городов присутствия для готового расчёта окупаемости ИИ-сотрудников и технического задания под ключ."
          canonicalPath="/solutions"
          jsonLd={buildBreadcrumbJsonLd([
            { name: 'Главная', path: '/' },
            { name: 'Отраслевые решения', path: '/solutions' }
          ])}
        />
        <Header />
        <main className="w-full max-w-6xl flex-grow space-y-6">
          <div className="relative p-4 rounded-2xl text-center">
            <RealisticSmokeBackdrop speed="slow" opacity={0.55} />
            <div className="relative z-10 space-y-2">
              <h1 className="text-2xl sm:text-4xl font-extrabold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                ИИ-продавцы для 50 отраслей и {hubCities.length || 228} городов
              </h1>
              <p className="text-sm sm:text-base text-amber-50/90 max-w-3xl mx-auto">
                Готовые архитектуры с расчётом экономии ФОТ по реальным зарплатам из базы данных для г. {activeHubCity.name}.
              </p>
            </div>
          </div>

          <SolutionsFilterBar
            industries={hubIndustries}
            cities={hubCities}
            selectedCategories={selectedCategories}
            onToggleCategory={(c) =>
              setSelectedCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
            }
            onSetCategories={setSelectedCategories}
            selectedDirections={selectedDirections}
            onToggleDirection={(d) =>
              setSelectedDirections((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))
            }
            onClearDirections={() => setSelectedDirections([])}
            selectedSegments={selectedSegments}
            onToggleSegment={(s) =>
              setSelectedSegments((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
            }
            onClearSegments={() => setSelectedSegments([])}
            selectedCitySlug={selectedCitySlug}
            onSelectCitySlug={setSelectedCitySlug}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onClearAll={() => {
              setSelectedCategories([]);
              setSelectedDirections([]);
              setSelectedSegments([]);
              setSearchQuery('');
              setSortBy('default');
            }}
          />

          <div className="text-sm text-zinc-300 px-1 relative z-10">
            Найдено отраслей: <span className="text-white font-semibold">{filteredHubIndustries.length}</span> из {hubIndustries.length} · Город расчёта: <span className="text-amber-300 font-semibold">{activeHubCity.name}</span> ({Number(activeHubCity.avg_salary).toLocaleString('ru-RU')} ₽)
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
            {filteredHubIndustries.map((ind) => {
              const { monthlyPrice, devPrice } = getIndustryPricing(ind);
              return (
                <div
                  key={ind.id}
                  className="rounded-3xl bg-black/50 backdrop-blur-2xl border border-amber-400/30 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="text-sm text-amber-200/80">
                      {ind.marketplaceCategory} · {ind.direction} · {ind.segment}
                    </div>
                    <h2 className="text-lg font-bold bg-gradient-to-r from-amber-100 to-amber-300 bg-clip-text text-transparent leading-snug">
                      {ind.shortLabel}
                    </h2>
                    <p className="text-sm text-amber-50/90 leading-relaxed">{ind.summary}</p>
                    <div className="pt-2 border-t border-white/10 space-y-1 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-300">Разработка:</span>
                        <span className="text-white font-semibold font-mono">от {devPrice.toLocaleString('ru-RU')} ₽ разово</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-300">Подписка ({ind.paybackDays} дн. окуп.):</span>
                        <span className="text-amber-300 font-bold font-mono">от {monthlyPrice.toLocaleString('ru-RU')} ₽/мес</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/solutions/${ind.slug}/${activeHubCity.slug}`}
                      className="liquid-bubble-secondary px-4 py-2 rounded-xl border border-amber-300/65 text-white text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <span>Расчёт ({activeHubCity.name})</span>
                      <ArrowRight className="w-4 h-4 text-amber-300" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
        <GlobalFooter />
      </div>
    );
  }

  // Specific Industry / City Cluster Page
  const { industry, city, allCitiesSample } = clusterData;
  const { monthlyPrice, devPrice } = getIndustryPricing(industry);
  const hasCity = Boolean(citySlug);
  const canonicalPath = hasCity ? `/solutions/${industry.slug}/${city.slug}` : `/solutions/${industry.slug}`;
  const locationPhrase = hasCity ? ` в г. ${city.name}` : '';

  const matchingCities = useMemo(() => {
    const q = cityFilterQuery.toLowerCase().trim();
    const list = q
      ? allCitiesSample.filter((c) => c.name.toLowerCase().includes(q))
      : allCitiesSample;
    return list.slice(0, q ? 60 : 36);
  }, [allCitiesSample, cityFilterQuery]);

  const clusterJsonLd = [
    buildBreadcrumbJsonLd([
      { name: 'Главная', path: '/' },
      { name: 'Отраслевые решения', path: '/solutions' },
      { name: industry.shortLabel, path: `/solutions/${industry.slug}` },
      ...(hasCity ? [{ name: city.name, path: canonicalPath }] : [])
    ]),
    {
      '@type': 'Service',
      name: `${industry.title}${locationPhrase}`,
      provider: { '@id': `${origin}/#organization` },
      areaServed: hasCity ? city.name : 'Россия и СНГ',
      description: industry.summary,
      offers: { '@type': 'Offer', price: String(monthlyPrice), priceCurrency: 'RUB', url: `${origin}${canonicalPath}` }
    },
    {
      '@type': 'FAQPage',
      mainEntity: industry.faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    }
  ];

  return (
    <div className="min-h-screen flex flex-col items-center p-3 md:p-6">
      <PageSeo
        title={`${industry.title}${locationPhrase} — стоимость и окупаемость SAV AI`}
        description={`${industry.summary} Разработка под ключ от ${devPrice.toLocaleString('ru-RU')} ₽ разово, подписка от ${monthlyPrice.toLocaleString('ru-RU')} ₽/мес.`}
        keywords={`${industry.title}, ИИ продавец ${city.name}, автоматизация ${industry.shortLabel}`}
        canonicalPath={canonicalPath}
        jsonLd={clusterJsonLd}
      />
      <Header />

      <main className="w-full max-w-6xl flex-grow space-y-6">
        {/* Hero Block */}
        <div className="relative p-4 sm:p-6 rounded-3xl bg-black/45 backdrop-blur-2xl border border-amber-400/35 space-y-4">
          <RealisticSmokeBackdrop speed="slow" opacity={0.45} />
          <div className="relative z-10 space-y-3">
            <div className="text-sm text-amber-200/85">
              {industry.marketplaceCategory} · {industry.direction} · {industry.segment}
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-400 bg-clip-text text-transparent leading-snug">
              {industry.h1Prefix}{locationPhrase}
            </h1>
            <p className="text-sm sm:text-base text-amber-50/90 leading-relaxed max-w-3xl">
              {industry.summary}
            </p>

            {/* Key Pricing & ROI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-4 rounded-2xl bg-black/45 border border-white/15">
                <div className="text-sm text-zinc-300">Стоимость внедрения</div>
                <div className="text-xl font-extrabold text-amber-300 mt-1">
                  от {devPrice.toLocaleString('ru-RU')} ₽ разово
                </div>
                <div className="text-sm text-zinc-300 mt-0.5">
                  Подписка: от {monthlyPrice.toLocaleString('ru-RU')} ₽/мес
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-black/45 border border-white/15">
                <div className="text-sm text-zinc-300">Окупаемость ({city.name})</div>
                <div className="text-xl font-extrabold text-white mt-1">{industry.paybackDays} дней</div>
                <div className="text-sm text-zinc-400 mt-0.5">
                  Зарплата 1 сотр.: {city.calculatedDeptSalary.toLocaleString('ru-RU')} ₽/мес
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-black/45 border border-white/15">
                <div className="text-sm text-zinc-300">Ожидаемый эффект</div>
                <div className="text-xl font-extrabold text-amber-300 mt-1">{industry.conversionLift}</div>
                <div className="text-sm text-zinc-400 mt-0.5">Ответ: {industry.responseTimeAfter}</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleLaunchClusterCalculator(clusterData)}
                className="liquid-bubble-gold px-5 py-3 rounded-2xl text-stone-950 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Calculator className="w-4 h-4 shrink-0" />
                <span>Рассчитать смету для г. {city.name}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <Link
                to="/#live-sandbox"
                className="liquid-bubble-secondary px-5 py-3 rounded-2xl border border-amber-300/60 text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <Bot className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Протестировать ИИ-продавца онлайн</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Tasks & Integrations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-black/45 backdrop-blur-2xl border border-white/20 p-5 space-y-3">
            <h2 className="text-lg sm:text-xl font-bold text-amber-200 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-300" />
              <span>Что берёт на себя ИИ-сотрудник</span>
            </h2>
            <ul className="space-y-2.5 text-sm sm:text-base text-amber-50">
              {industry.tasks.map((task) => (
                <li key={task} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-1" />
                  <span>{task}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl bg-black/45 backdrop-blur-2xl border border-white/20 p-5 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-amber-200">
              Каналы и интеграции под ключ
            </h2>
            <p className="text-sm sm:text-base text-amber-100 leading-relaxed">
              {industry.integrations.join(' · ')}
            </p>
            <div className="space-y-2.5 pt-2 border-t border-white/15">
              <h3 className="text-base font-bold text-white">Частые вопросы</h3>
              {industry.faq.map((item) => (
                <div key={item.q} className="space-y-1 text-sm">
                  <div className="font-semibold text-amber-200">{item.q}</div>
                  <div className="text-zinc-300 leading-relaxed">{item.a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* All 228 DB Cities Switcher */}
        <div className="rounded-3xl bg-black/40 backdrop-blur-xl border border-white/15 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-base font-bold text-amber-200">
              <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Расчёт «{industry.shortLabel}» во всех {allCitiesSample.length} городах присутствия:</span>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={cityFilterQuery}
                onChange={(e) => setCityFilterQuery(e.target.value)}
                placeholder="Найти город..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/55 border border-white/20 text-white text-sm focus:outline-none focus:border-amber-300"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto pr-1">
            {matchingCities.map((c) => {
              const isCurrent = c.slug === city.slug && hasCity;
              return (
                <Link
                  key={c.slug}
                  to={`/solutions/${industry.slug}/${c.slug}`}
                  className={`px-3 py-1.5 rounded-xl text-sm border transition-all ${
                    isCurrent
                      ? 'border-amber-300 bg-amber-400/20 text-white font-bold'
                      : 'border-white/20 bg-black/40 text-amber-100/85 hover:border-amber-300/60 hover:text-white'
                  }`}
                >
                  {c.name}
                </Link>
              );
            })}
          </div>
        </div>
      </main>
      <GlobalFooter />
    </div>
  );
};

export default SolutionsClusterPage;
