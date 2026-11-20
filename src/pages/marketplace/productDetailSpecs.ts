// Standard tariff capability definitions based on specification
export const TARIFF_SPECS: Record<string, { devCost: number; tokenCount: string; msgs: string; dialogs: string; channels: string; features: string[] }> = {
  'лайт': {
    devCost: 18000,
    tokenCount: '10 млн токенов',
    msgs: '500 сообщений',
    dialogs: '50 диалогов',
    channels: 'Telegram бот или Чат на сайте на выбор',
    features: [
      'Консультация клиентов по базе знаний компании',
      'Расчет стоимости товаров и услуг по прайс-листу',
      'Отправка заявок и контактов клиентов в Telegram или Google Таблицу',
      'Отработка частых вопросов и базовых возражений клиентов',
      'Лимит: 10 млн токенов (500 сообщений, 50 диалогов в месяц)'
    ]
  },
  'эконом': {
    devCost: 36000,
    tokenCount: '20 млн токенов',
    msgs: '1000 сообщений',
    dialogs: '100 диалогов',
    channels: '3 мессенджера на выбор (Telegram, WhatsApp, Чат на сайте)',
    features: [
      'Консультация по расширенной базе знаний + встроенный скрипт продаж',
      'Расчет цены по калькулятору и сложному прайс-листу',
      'Отправка лидов в Telegram и Google Таблицы с уведомлением менеджера',
      'Отработка сложных возражений и дожим клиентов до сделки',
      'Автоматическая отправка коммерческих предложений и файлов',
      'Лимит: 20 млн токенов (1000 сообщений, 100 диалогов в месяц)'
    ]
  },
  'стандарт': {
    devCost: 72000,
    tokenCount: '50 млн токенов',
    msgs: '2500 сообщений',
    dialogs: '250 диалогов',
    channels: 'Любое количество каналов связи без ограничений',
    features: [
      'База знаний любого объема (каталоги, регламенты, инструкции)',
      'Индивидуальный калькулятор параметров и конфигуратор заказа',
      'Двусторонняя интеграция с CRM (amoCRM, Битрикс24), Telegram, чатом и таблицами',
      'Автоматическое формирование договоров, счетов и коммерческих предложений',
      'Любое количество мессенджеров и соцсетей',
      'Лимит: 50 млн токенов (2500 сообщений, 250 диалогов в месяц)'
    ]
  },
  'премиум': {
    devCost: 144000,
    tokenCount: '200 млн токенов',
    msgs: '10000 сообщений',
    dialogs: '1000 диалогов',
    channels: 'Все каналы + омниканальный контур + авто-напоминания',
    features: [
      'Несколько баз знаний под разные филиалы, отделы и линейки продуктов',
      'Полная интеграция в CRM-систему с переводом на ответственного менеджера',
      'Система автоматических напоминаний и прогрева клиентов по расписанию',
      'Глубокая аналитика диалогов и конверсий с формированием отчетов',
      'Лимит: 200 млн токенов (10000 сообщений, 1000 диалогов в месяц)'
    ]
  },
  'vip': {
    devCost: 288000,
    tokenCount: '400 млн токенов',
    msgs: '20000 сообщений',
    dialogs: '2000 диалогов',
    channels: 'Мультиагентный контур + API сторонних сервисов',
    features: [
      'Думающие LLM модели + автономные ИИ-агенты с цепочками рассуждений',
      'Прямая интеграция по API со сторонними сервисами, 1С, складскими базами и ERP',
      'Индивидуальная кастомизация логики и сценариев под любые бизнес-процессы',
      'Персональный архитектор решений и приоритетная поддержка 24/7',
      'Лимит: 400 млн токенов (20000 сообщений, 2000 диалогов в месяц)'
    ]
  }
};

export interface TokenOption {
  id: string;
  tokens: string;
  tokenCountNum: number;
  messages: string;
  dialogs: string;
  price: number;
  isBase?: boolean;
}

export const TOKEN_TIERS: TokenOption[] = [
  {
    id: 'tok_0',
    tokens: '0 млн токенов',
    tokenCountNum: 0,
    messages: 'Базовый лимит выбранного тарифа',
    dialogs: 'Включено в тариф',
    price: 0,
    isBase: true
  },
  {
    id: 'tok_10',
    tokens: '10 млн токенов',
    tokenCountNum: 10,
    messages: '500 сообщений',
    dialogs: '50 диалогов',
    price: 600
  },
  {
    id: 'tok_50',
    tokens: '50 млн токенов',
    tokenCountNum: 50,
    messages: '2 500 сообщений',
    dialogs: '250 диалогов',
    price: 3000
  },
  {
    id: 'tok_200',
    tokens: '200 млн токенов',
    tokenCountNum: 200,
    messages: '10 000 сообщений',
    dialogs: '1 000 диалогов',
    price: 12000
  },
  {
    id: 'tok_400',
    tokens: '400 млн токенов',
    tokenCountNum: 400,
    messages: '20 000 сообщений',
    dialogs: '2 000 диалогов',
    price: 24000
  }
];

export const cleanTariffName = (name?: string): string => {
  if (!name) return 'Лайт';
  return name.replace(/^тариф\s*[:«"']?\s*/i, '').replace(/[»"']$/g, '').trim() || 'Лайт';
};

export function buildMarketplaceAuditPayloads(params: {
  product: { id: string; name: string; category: string; imageUrl?: string; shortDescription: string };
  cleanSelectedTariffLabel: string;
  tariffSpec: { features: string[] };
  paymentModel: 'monthly' | 'onetime';
  activeSelectedPrice: number;
  chosenTokenObj: TokenOption;
  activePdfInfo?: { pdfUrl?: string; pdfId?: string; directCloudUrl?: string; filename?: string } | null;
}) {
  const { product, cleanSelectedTariffLabel, tariffSpec, paymentModel, activeSelectedPrice, chosenTokenObj, activePdfInfo } = params;
  const customNotes = `Продукт: ${product.name}\nТариф: ${cleanSelectedTariffLabel}\nФормат оплаты: ${paymentModel === 'monthly' ? 'Ежемесячная абонплата' : 'Единоразово за разработку под ключ'}\nВыбранные токены: ${chosenTokenObj.tokens} (${chosenTokenObj.messages}, ${chosenTokenObj.dialogs})\nИтоговая стоимость: ${activeSelectedPrice.toLocaleString('ru-RU')} ₽`;

  const marketplaceProductPayload = {
    productId: product.id,
    productName: product.name,
    productCategory: product.category,
    productImage: product.imageUrl,
    selectedTariff: cleanSelectedTariffLabel,
    tariffSpec,
    paymentModel,
    price: activeSelectedPrice,
    tokens: chosenTokenObj.tokens,
    messages: chosenTokenObj.messages,
    dialogs: chosenTokenObj.dialogs,
    shortDescription: product.shortDescription,
    pdfUrl: activePdfInfo?.pdfUrl,
    pdfId: activePdfInfo?.pdfId,
    directCloudUrl: activePdfInfo?.directCloudUrl,
    pdfFilename: activePdfInfo?.filename,
    source: 'marketplace_product_detail',
    customNotes,
  };

  const auditModalInitialData = {
    source: 'marketplace_product_detail',
    tariffName: product.name,
    tariffPackage: cleanSelectedTariffLabel,
    tariffDescription: product.shortDescription,
    tariffFeatures: tariffSpec.features,
    price: activeSelectedPrice,
    paymentType: paymentModel,
    imageUrl: product.imageUrl,
    pdfUrl: activePdfInfo?.pdfUrl,
    pdfId: activePdfInfo?.pdfId,
    pdfFilename: activePdfInfo?.filename,
    marketplaceProduct: marketplaceProductPayload,
    businessInfo: {
      sphere: product.category,
      category: product.category,
      companyName: '',
      description: product.shortDescription,
      imageUrl: product.imageUrl,
    },
    customNotes,
  };

  return { marketplaceProductPayload, auditModalInitialData };
}

export async function ensureCatalogProductPdf(params: {
  product: any;
  selectedVariant?: any;
  companyName?: string;
  additionalNote?: string;
}) {
  const { generateProductProposalPdf } = await import('@/utils/productProposalPdf');
  const uploaded = await generateProductProposalPdf({
    product: params.product,
    selectedVariant: params.selectedVariant,
    paymentModel: 'monthly',
    activeSelectedPrice: params.selectedVariant?.price || params.product?.price || 0,
    companyName: params.companyName,
    customNotes: params.additionalNote,
    userUid: typeof localStorage !== 'undefined' ? localStorage.getItem('sav_user_uid') || undefined : undefined,
    downloadFile: false
  });
  if (uploaded?.pdfUrl || uploaded?.pdfId) {
    return {
      pdfUrl: uploaded.pdfUrl,
      pdfId: uploaded.pdfId,
      directCloudUrl: uploaded.directCloudUrl,
      pdfFilename: uploaded.filename
    };
  }
  return null;
}

