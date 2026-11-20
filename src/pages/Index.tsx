import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTelegramAuth } from '@/contexts/TelegramAuthContext';
import Header from '../components/Header';
import SteampunkCockpit from '../components/SteampunkCockpit';
import DevModeToggle from '../components/DevModeToggle';
import GlobalFooter from '../components/GlobalFooter';
import PageSeo, { getCanonicalOrigin } from '../components/common/PageSeo';
import LiveAiSellerSandbox from '../components/landing/LiveAiSellerSandbox';
import { DIRECT_ASSETS } from '../utils/fileStorage';

const Index: React.FC = () => {
  const navigate = useNavigate();
  const { profile: telegramProfile } = useTelegramAuth();

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  const origin = getCanonicalOrigin();
  const homeJsonLd = [
    {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: 'SAV AI',
      url: origin,
      logo: { '@type': 'ImageObject', url: DIRECT_ASSETS.LOGO },
      description: 'Платформа разработки и внедрения автономных ИИ-агентов, голосовых роботов и нейросетевых сотрудников 24/7.'
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: origin,
      name: 'SAV AI',
      publisher: { '@id': `${origin}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/marketplace?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': 'SoftwareApplication',
      name: 'SAV AI Platform',
      operatingSystem: 'Web, Telegram, All',
      applicationCategory: 'BusinessApplication',
      offers: { '@type': 'Offer', price: '3600', priceCurrency: 'RUB' },
      description: 'Платформа проектирования, расчета смет и внедрения ИИ-агентов под ключ.'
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
      '@id': `${origin}/#${nav.id}`,
      name: nav.name,
      description: nav.desc,
      url: `${origin}${nav.path}`
    }))
  ];

  return (
    <div className="min-h-screen flex flex-col items-center p-3 md:p-4 lg:p-6 relative">
      <PageSeo
        title="SAV AI — Платформа автономных ИИ-агентов и автоматизации бизнеса"
        description="Разработка и внедрение автономных ИИ-продавцов, голосовых роботов и нейро-сотрудников 24/7. Расчет окупаемости для 228 городов РФ и смета онлайн."
        keywords="ИИ агенты, ИИ продавец, автоматизация бизнеса, нейро-сотрудник, чат бот для бизнеса, SAV AI"
        canonicalPath="/"
        jsonLd={homeJsonLd}
      />
      <DevModeToggle />
      <Header onLogoClick={() => navigate('/')} />
      <main className="w-full flex-grow mt-1 md:mt-3">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full"
        >
          <SteampunkCockpit
            onClassify={() => handleNavigation('/ai-seller/result')}
            onCalculator={() => handleNavigation('/calculator')}
          />
          <LiveAiSellerSandbox />
        </motion.div>
      </main>
      <GlobalFooter />
    </div>
  );
};

export default Index;
