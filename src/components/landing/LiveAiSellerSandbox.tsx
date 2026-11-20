import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Send,
  ArrowRight,
  Bot,
  User,
  Calculator,
  Sparkles,
  CheckCircle2,
  MapPin,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { getOrGenerateUID } from '@/lib/uidHelper';
import { getStoredAttribution, trackRetargetingEvent } from '@/lib/retargetingTracker';
import RealisticSmokeBackdrop from '../RealisticSmokeBackdrop';
import MiniAudioField from '../MiniAudioField';
import SolutionsFilterBar, {
  ClusterIndustryItem,
  ClusterCityItem,
  SolutionsSortMode
} from './SolutionsFilterBar';

interface SandboxMessage {
  role: 'user' | 'assistant';
  text: string;
}

const FALLBACK_INDUSTRIES: ClusterIndustryItem[] = [
  {
    id: 'algo_01',
    slug: 'nedvizhimost',
    shortLabel: 'Недвижимость и застройщики',
    title: 'ИИ-продавец: Недвижимость: Первичный рынок и застройщики',
    h1Prefix: 'ИИ-продавец для агентств недвижимости и застройщиков',
    marketplaceCategory: 'SAV Строительство',
    direction: 'Услуги',
    segment: 'B2C',
    department: 'Отдел продаж',
    deptCoeff: 1,
    defaultEmployees: 3,
    conversionLift: '+38% к записям на показ',
    responseTimeAfter: '5 секунд 24/7',
    paybackDays: 19,
    isPopular: true,
    sortOrder: 1,
    summary: 'Подбор планировок по бюджету и ипотеке, квалификация покупателя и запись на просмотр в CRM 24/7.',
    tasks: [],
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'amoCRM'],
    faq: [],
    sandboxNicheId: 'real_estate',
    starterPrompts: [
      'Двушка для семьи до 14 млн ₽, интересует ипотека',
      'Ищу студию для инвестиций со сдачей в 2026 году',
      'Пришлите подборку планировок с ценами в Telegram'
    ],
    tzTemplate: 'Автономный ИИ-продавец для недвижимости: подбор квартир и объектов по бюджету и ипотеке, запись на просмотры и синхронизация с CRM 24/7.',
    monthlyPrice: 3840,
    devPrice: 19200
  },
  {
    id: 'algo_10',
    slug: 'opt-b2b',
    shortLabel: 'B2B Оптовые поставки',
    title: 'ИИ-продавец: B2B Оптовые поставки сырья и материалов',
    h1Prefix: 'ИИ-продавец для оптовых компаний B2B',
    marketplaceCategory: 'SAV Производство',
    direction: 'Товары',
    segment: 'B2B',
    department: 'Отдел продаж',
    deptCoeff: 1,
    defaultEmployees: 3,
    conversionLift: '+34% к выставленным счетам',
    responseTimeAfter: '5 секунд 24/7',
    paybackDays: 16,
    isPopular: true,
    sortOrder: 10,
    summary: 'Приём оптовых спецификаций, расчёт скидки и доставки, генерация КП и выставление счетов.',
    tasks: [],
    integrations: ['Telegram', 'WhatsApp', '1С', 'Битрикс24'],
    faq: [],
    sandboxNicheId: 'b2b_opt',
    starterPrompts: [
      'Нужна партия от 500 шт с доставкой в Москву на следующей неделе',
      'Пришлите оптовый прайс и условия отсрочки платежа',
      'Выставите счёт и договор на ООО по ИНН?'
    ],
    tzTemplate: 'ИИ-продавец для оптовых продаж B2B: приём заявок, расчёт партии, проверка ИНН и выставление счетов 24/7.',
    monthlyPrice: 5500,
    devPrice: 27500
  }
];

const FALLBACK_CITIES: ClusterCityItem[] = [
  { name: 'Москва', slug: 'moskva', avg_salary: 145000 },
  { name: 'Санкт-Петербург', slug: 'sankt-peterburg', avg_salary: 108000 },
  { name: 'Екатеринбург', slug: 'ekaterinburg', avg_salary: 84251 }
];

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

export const LiveAiSellerSandbox: React.FC = () => {
  const navigate = useNavigate();
  const [industries, setIndustries] = useState<ClusterIndustryItem[]>(FALLBACK_INDUSTRIES);
  const [cities, setCities] = useState<ClusterCityItem[]>(FALLBACK_CITIES);

  // Marketplace-synchronized filter states
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedDirections, setSelectedDirections] = useState<string[]>([]);
  const [selectedSegments, setSelectedSegments] = useState<string[]>([]);
  const [selectedCitySlug, setSelectedCitySlug] = useState<string>('moskva');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SolutionsSortMode>('default');

  // Selected industry inside sandbox + chat state
  const [selectedSlug, setSelectedSlug] = useState<string>('nedvizhimost');
  const [messages, setMessages] = useState<SandboxMessage[]>([]);
  const [quickPrompts, setQuickPrompts] = useState<[string, string, string]>(
    FALLBACK_INDUSTRIES[0].starterPrompts
  );
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [generatedTz, setGeneratedTz] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadStatus, setLeadStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [visibleGridCount, setVisibleGridCount] = useState<number>(9);
  const [showAllPicker, setShowAllPicker] = useState<boolean>(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/ai/seo-clusters')
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success) return;
        if (Array.isArray(json.industries) && json.industries.length > 0) {
          setIndustries(json.industries);
        }
        const cityList: ClusterCityItem[] = Array.isArray(json.allCities)
          ? json.allCities
          : Array.isArray(json.topCities)
          ? json.topCities
          : [];
        if (cityList.length > 0) {
          setCities(cityList);
          const hasMsk = cityList.some((c) => c.slug === 'moskva');
          if (!hasMsk) setSelectedCitySlug(cityList[0].slug);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeCity = useMemo(
    () => cities.find((c) => c.slug === selectedCitySlug) || cities[0] || FALLBACK_CITIES[0],
    [cities, selectedCitySlug]
  );

  // Filtered & sorted 50 industries using Marketplace filter model
  const filteredIndustries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return industries
      .filter((ind) => {
        const matchCat =
          selectedCategories.length === 0 || selectedCategories.includes(ind.marketplaceCategory);
        const matchDir =
          selectedDirections.length === 0 || selectedDirections.includes(ind.direction);
        const matchSeg =
          selectedSegments.length === 0 ||
          selectedSegments.some((s) => ind.segment.includes(s));
        const matchSearch =
          !q ||
          ind.shortLabel.toLowerCase().includes(q) ||
          ind.title.toLowerCase().includes(q) ||
          ind.summary.toLowerCase().includes(q) ||
          ind.marketplaceCategory.toLowerCase().includes(q);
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
    industries,
    selectedCategories,
    selectedDirections,
    selectedSegments,
    searchQuery,
    sortBy,
    activeCity
  ]);

  const selectedIndustry = useMemo(() => {
    return (
      industries.find((ind) => ind.slug === selectedSlug) ||
      filteredIndustries[0] ||
      industries[0]
    );
  }, [industries, filteredIndustries, selectedSlug]);

  // Synchronize greeting & 3 starter buttons whenever selectedIndustry changes
  useEffect(() => {
    if (!selectedIndustry) return;
    setMessages([
      {
        role: 'assistant',
        text: `Здравствуйте! Я ИИ-продавец для направления «${selectedIndustry.shortLabel}». ${selectedIndustry.summary} Подскажите, какой запрос или задачу вы хотите протестировать?`
      }
    ]);
    setQuickPrompts(selectedIndustry.starterPrompts);
    setGeneratedTz('');
    setLeadStatus('idle');
  }, [selectedIndustry?.slug]);

  // Auto-switch to first matching industry if filters narrow out current selection
  useEffect(() => {
    if (
      filteredIndustries.length > 0 &&
      !filteredIndustries.some((ind) => ind.slug === selectedSlug)
    ) {
      setSelectedSlug(filteredIndustries[0].slug);
    }
  }, [filteredIndustries, selectedSlug]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const handleSelectIndustry = (ind: ClusterIndustryItem) => {
    setSelectedSlug(ind.slug);
    setShowAllPicker(false);
    trackRetargetingEvent('sandbox_niche_select', {
      niche: ind.shortLabel,
      clusterSlug: ind.slug,
      city: activeCity.name
    });
  };

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isSending || !selectedIndustry) return;

    const nextHistory: SandboxMessage[] = [...messages, { role: 'user', text: clean }];
    setMessages(nextHistory);
    setInputText('');
    setIsSending(true);

    trackRetargetingEvent('sandbox_message', {
      niche: selectedIndustry.shortLabel,
      clusterSlug: selectedIndustry.slug,
      city: activeCity.name
    });

    try {
      const res = await fetch('/api/v1/ai/demo-sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          industrySlug: selectedIndustry.slug,
          nicheId: selectedIndustry.sandboxNicheId,
          nicheLabel: selectedIndustry.shortLabel,
          messages: nextHistory,
          userMessage: clean,
          uid: getOrGenerateUID()
        })
      });
      const json = await res.json();
      if (json.success && json.reply) {
        setMessages((prev) => [...prev, { role: 'assistant', text: json.reply }]);
        if (Array.isArray(json.suggestedPrompts) && json.suggestedPrompts.length === 3) {
          setQuickPrompts(json.suggestedPrompts as [string, string, string]);
        }
        if (json.calculatorTz) setGeneratedTz(json.calculatorTz);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: 'Запрос зафиксирован! Оставьте Telegram или телефон, чтобы получить персональный сценарий и расчёт под ваш отдел.'
          }
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Отличный запрос! Уточните удобный контакт (Telegram или телефон) для отправки готовой сметы.'
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleTransferToCalculator = () => {
    if (!selectedIndustry) return;
    const transcript = messages
      .map((m) => `${m.role === 'user' ? 'Клиент' : 'ИИ-продавец'}: ${m.text}`)
      .join('\n');
    const tzText =
      generatedTz ||
      `${selectedIndustry.tzTemplate}\nГород: ${activeCity.name}.\n\nПример сценария:\n${transcript}`;

    sessionStorage.setItem('sav-calculator-tz', tzText);
    sessionStorage.setItem('sav-calculator-dictation', tzText);
    sessionStorage.setItem('sav-business-description', tzText);
    localStorage.setItem('sav_calculator_tz', tzText);
    localStorage.setItem('sav_calculator_tz_updated_at', String(Date.now()));
    sessionStorage.setItem('sav-company-name', selectedIndustry.shortLabel);
    localStorage.setItem('sav_company_name', selectedIndustry.shortLabel);

    const calcState = {
      company: selectedIndustry.shortLabel,
      product: selectedIndustry.title,
      city: activeCity.name,
      department: selectedIndustry.department,
      employeeCount: String(selectedIndustry.defaultEmployees),
      averageSalary: String(
        Math.round((activeCity.avg_salary * (selectedIndustry.deptCoeff || 1)) / 500) * 500
      ),
      avgSalary: activeCity.avg_salary,
      maintenance: 'Да',
      functionality: tzText,
      comment: selectedIndustry.summary
    };
    const serialized = JSON.stringify(calcState);
    sessionStorage.setItem('sav-calculator-data', serialized);
    localStorage.setItem('sav_calculator_data', serialized);
    localStorage.setItem('sav_calculator_data_updated_at', String(Date.now()));

    trackRetargetingEvent('sandbox_to_calculator', {
      niche: selectedIndustry.shortLabel,
      clusterSlug: selectedIndustry.slug,
      city: activeCity.name
    });

    navigate('/calculator');
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadContact.trim() || leadStatus === 'sending' || !selectedIndustry) return;
    setLeadStatus('sending');

    const transcript = messages.map((m) => `${m.role === 'user' ? 'Клиент' : 'ИИ'}: ${m.text}`).join(' | ');
    try {
      await fetch('/api/v1/ai/sandbox-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nicheLabel: selectedIndustry.shortLabel,
          contact: leadContact.trim(),
          dialogue: transcript,
          city: activeCity.name,
          clusterSlug: selectedIndustry.slug,
          attribution: getStoredAttribution()
        })
      });
      setLeadStatus('sent');
      trackRetargetingEvent('sandbox_lead_submit', {
        niche: selectedIndustry.shortLabel,
        clusterSlug: selectedIndustry.slug,
        city: activeCity.name
      });
    } catch {
      setLeadStatus('sent');
    }
  };

  const pickerIndustries = showAllPicker ? filteredIndustries : filteredIndustries.slice(0, 6);
  const gridIndustries = filteredIndustries.slice(0, visibleGridCount);

  return (
    <section
      id="live-sandbox"
      className="w-full max-w-6xl mx-auto mt-6 lg:mt-10 px-1 sm:px-2 relative z-10"
    >
      {/* Transparent outer wrapper */}
      <div className="bg-transparent border-0 p-1 sm:p-2 space-y-5">
        {/* Heading with dark smoke animation */}
        <div className="relative p-3 sm:p-4 rounded-2xl overflow-visible text-center max-w-3xl mx-auto">
          <RealisticSmokeBackdrop speed="slow" opacity={0.55} />
          <div className="relative z-10 space-y-2">
            <h2 className="text-xl sm:text-3xl font-extrabold bg-gradient-to-r from-amber-100 via-yellow-200 to-amber-400 bg-clip-text text-transparent leading-snug">
              Живая демо-песочница ИИ-продавца за 10 секунд
            </h2>
            <p className="text-sm sm:text-base text-amber-50/90 leading-relaxed">
              Фильтруйте по всем 50 отраслям, направлениям, сегментам и 228 городам России — протестируйте живой диалог голосом или текстом прямо на этой странице.
            </p>
          </div>
        </div>

        {/* Shared Marketplace Foreground Filter Bar (Categories, Direction, Segment, City, Sort, Search) */}
        <SolutionsFilterBar
          industries={industries}
          cities={cities}
          selectedCategories={selectedCategories}
          onToggleCategory={(c) =>
            setSelectedCategories((prev) =>
              prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
            )
          }
          onSetCategories={setSelectedCategories}
          selectedDirections={selectedDirections}
          onToggleDirection={(d) =>
            setSelectedDirections((prev) =>
              prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
            )
          }
          onClearDirections={() => setSelectedDirections([])}
          selectedSegments={selectedSegments}
          onToggleSegment={(s) =>
            setSelectedSegments((prev) =>
              prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
            )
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

        {/* Industry Selector Chips inside Sandbox (shows filtered subset from 50, expandable) */}
        <div className="space-y-2 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-amber-100/90">
            <span>
              Выберите отрасль для теста ({filteredIndustries.length} из {industries.length}):
            </span>
            {filteredIndustries.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllPicker((prev) => !prev)}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-100 font-semibold cursor-pointer"
              >
                <span>
                  {showAllPicker ? 'Свернуть список' : `Показать все ${filteredIndustries.length} отраслей`}
                </span>
                {showAllPicker ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {pickerIndustries.map((ind) => {
              const active = selectedIndustry?.slug === ind.slug;
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => handleSelectIndustry(ind)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-sm text-left transition-all relative overflow-hidden cursor-pointer ${
                    active
                      ? 'liquid-bubble-secondary border-amber-300/90 bg-gradient-to-r from-amber-400/25 via-yellow-300/15 to-amber-500/20 text-white font-bold shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                      : 'liquid-bubble-secondary border-white/20 bg-black/45 text-amber-100/85 hover:border-amber-300/55 hover:text-white font-medium'
                  }`}
                >
                  <span className="liquid-bubble-glare" />
                  <span className="relative z-10 block truncate">{ind.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Width Liquid Glass Chat Sandbox (No right-hand CRM Qualification block) */}
        {selectedIndustry && (
          <div className="rounded-3xl bg-black/50 backdrop-blur-2xl border border-amber-400/35 p-4 sm:p-6 flex flex-col gap-4 shadow-2xl relative z-10">
            {/* Chat Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/15">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl liquid-bubble-secondary border border-amber-400/50 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold text-white truncate">
                    ИИ-продавец · {selectedIndustry.shortLabel}
                  </div>
                  <div className="text-sm text-amber-200/85">
                    {selectedIndustry.marketplaceCategory} · {selectedIndustry.direction} · {selectedIndustry.segment} · г. {activeCity.name}
                  </div>
                </div>
              </div>
              <Link
                to={`/solutions/${selectedIndustry.slug}/${activeCity.slug}`}
                className="text-sm text-amber-300 hover:text-amber-100 underline whitespace-nowrap shrink-0"
              >
                Открыть расчёт для г. {activeCity.name}
              </Link>
            </div>

            {/* Dialogue Messages */}
            <div
              ref={chatScrollRef}
              className="space-y-3 max-h-[300px] min-h-[190px] overflow-y-auto pr-1 custom-scrollbar"
            >
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && <Bot className="w-4 h-4 text-amber-300 mt-2 shrink-0" />}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-amber-400/20 border border-amber-300/50 text-white'
                        : 'bg-black/45 border border-white/15 text-amber-50'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === 'user' && <User className="w-4 h-4 text-amber-200 mt-2 shrink-0" />}
                </div>
              ))}
              {isSending && (
                <div className="flex items-center gap-2 text-sm text-amber-200/85 px-2 py-1">
                  <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
                  <span>ИИ-продавец готовит ответ и следующие сценарии...</span>
                </div>
              )}
            </div>

            {/* 3 Dynamic Context-Aware Client Reply Buttons */}
            <div className="space-y-1.5">
              <div className="text-sm text-zinc-300">
                Варианты вашего следующего ответа:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isSending}
                    onClick={() => sendMessage(q)}
                    className="text-left px-3.5 py-2.5 rounded-xl text-sm liquid-bubble-secondary border border-white/20 hover:border-amber-300/75 text-amber-100 hover:text-white transition-all cursor-pointer leading-snug"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Voice & Text Input Form with MiniAudioField */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(inputText);
              }}
              className="flex items-center gap-2"
            >
              <div className="flex-1 min-w-0">
                <MiniAudioField
                  id="sandbox-chat-input"
                  value={inputText}
                  onChange={setInputText}
                  disabled={isSending}
                  placeholder="Напишите или продиктуйте свой вопрос..."
                  className="glass-input px-3 py-1 rounded-2xl border border-white/20 bg-black/50 backdrop-blur-xl focus-within:border-amber-300 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={isSending || !inputText.trim()}
                className="liquid-bubble-secondary px-3.5 sm:px-4 py-2.5 rounded-xl border border-amber-300/60 text-white text-sm font-semibold flex items-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer min-h-[46px]"
              >
                <span className="liquid-bubble-glare" />
                <Send className="w-4 h-4 text-amber-300 relative z-10" />
                <span className="hidden sm:inline relative z-10">Отправить</span>
              </button>
            </form>

            {/* Bottom Conversion Row: Calculator Transfer + Voice Test-Drive Lead */}
            <div className="pt-3 border-t border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-5">
                <button
                  type="button"
                  onClick={handleTransferToCalculator}
                  className="w-full py-3 px-4 rounded-2xl liquid-bubble-secondary border border-amber-300/75 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 hover:scale-[1.01] transition-all cursor-pointer"
                >
                  <span className="liquid-bubble-glare" />
                  <Calculator className="w-4 h-4 text-amber-300 relative z-10 shrink-0" />
                  <span className="relative z-10">Рассчитать смету по этому сценарию</span>
                  <ArrowRight className="w-4 h-4 text-amber-300 relative z-10 shrink-0" />
                </button>
              </div>

              <div className="lg:col-span-7">
                {leadStatus === 'sent' ? (
                  <div className="p-3 rounded-2xl bg-black/45 border border-amber-300/60 text-sm text-amber-100 flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
                    <span>Заявка отправлена! Подготовим прототип под вашу компанию и свяжемся по указанному контакту.</span>
                  </div>
                ) : (
                  <form onSubmit={handleLeadSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <MiniAudioField
                        id="sandbox-lead-contact-input"
                        value={leadContact}
                        onChange={setLeadContact}
                        disabled={leadStatus === 'sending'}
                        placeholder="Оставьте Telegram @ник или телефон для тест-драйва..."
                        className="glass-input px-3 py-1 rounded-xl border border-white/20 bg-black/50 backdrop-blur-xl focus-within:border-amber-300 transition-all"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={leadStatus === 'sending' || !leadContact.trim()}
                      className="liquid-bubble-gold px-5 py-2.5 rounded-xl text-stone-950 font-bold text-sm shrink-0 disabled:opacity-50 cursor-pointer min-h-[46px]"
                    >
                      <span className="liquid-bubble-glare" />
                      <span className="relative z-10">Хочу тест</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Regional & 50-Industry SEO Solutions Matrix with Real DB Salaries */}
        <div className="rounded-3xl bg-black/40 backdrop-blur-xl border border-white/15 p-4 sm:p-5 flex flex-col gap-4 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-amber-200">
              <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Готовые отраслевые решения и расчёты окупаемости по городам России ({filteredIndustries.length} из {industries.length} отраслей · г. {activeCity.name}):
              </span>
            </div>
            <Link
              to="/solutions"
              className="text-sm text-amber-300 hover:text-amber-100 underline whitespace-nowrap"
            >
              Все 50 отраслей и {cities.length} городов →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gridIndustries.map((ind) => {
              const { monthlyPrice, devPrice } = getIndustryPricing(ind);
              return (
                <Link
                  key={ind.id}
                  to={`/solutions/${ind.slug}/${activeCity.slug}`}
                  className="p-3.5 rounded-2xl liquid-bubble-secondary border border-white/15 hover:border-amber-300/70 transition-all flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="text-sm sm:text-base font-bold text-white leading-snug">
                      {ind.shortLabel}
                    </div>
                    <div className="text-sm text-amber-200/80 mt-0.5">
                      {ind.marketplaceCategory} · {ind.direction} · {ind.segment}
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-white/10 space-y-1 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-300">Разработка:</span>
                      <span className="text-white font-semibold font-mono">
                        от {devPrice.toLocaleString('ru-RU')} ₽ разово
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-300">Подписка ({ind.paybackDays} дн. окуп.):</span>
                      <span className="text-amber-300 font-bold font-mono">
                        от {monthlyPrice.toLocaleString('ru-RU')} ₽/мес
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {filteredIndustries.length > 9 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() =>
                  setVisibleGridCount((prev) =>
                    prev < filteredIndustries.length ? filteredIndustries.length : 9
                  )
                }
                className="liquid-bubble-secondary px-5 py-2.5 rounded-xl border border-amber-300/50 text-amber-100 hover:text-white text-sm font-semibold cursor-pointer"
              >
                {visibleGridCount < filteredIndustries.length
                  ? `Показать все ${filteredIndustries.length} отраслей для г. ${activeCity.name}`
                  : 'Свернуть до первых 9 отраслей'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default LiveAiSellerSandbox;
