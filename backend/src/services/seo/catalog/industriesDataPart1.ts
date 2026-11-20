export interface RawAlgoSeed {
  id: string;
  slug?: string;
  shortLabel?: string;
  name: string;
  description: string;
  sphere: string;
  direction: 'Товары' | 'Услуги';
  segment: 'B2C' | 'B2B' | 'B2C / B2B';
  department?: string;
  deptCoeff?: number;
  defaultEmployees?: number;
  conversionLift?: string;
  paybackDays?: number;
  sortOrder: number;
  isPopular: boolean;
  integrations?: string[];
  starterPrompts?: [string, string, string];
  faq?: Array<{ q: string; a: string }>;
}

export const SPHERE_TO_MARKETPLACE_CAT: Record<string, string> = {
  Строительство: 'SAV Строительство',
  Транспорт: 'SAV Транспорт',
  Здоровье: 'SAV Здоровье',
  Образование: 'SAV Образование',
  Производство: 'SAV Производство',
  Технологии: 'SAV Технологии',
  Досуг: 'SAV Досуг',
  Торговля: 'SAV Торговля',
  Реклама: 'SAV Реклама',
  Другое: 'SAV Другое'
};

export const INDUSTRIES_PART_1: RawAlgoSeed[] = [
  {
    id: 'algo_01',
    slug: 'nedvizhimost',
    shortLabel: 'Недвижимость и застройщики',
    name: 'Недвижимость: Первичный рынок и застройщики',
    description: 'Квалификация покупателей новостроек по бюджету, ипотеке и срокам, отправка планировок и запись на показ в отдел продаж.',
    sphere: 'Строительство',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+38% к записям на показ',
    paybackDays: 19,
    sortOrder: 1,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'Циан', 'amoCRM', 'Битрикс24'],
    starterPrompts: [
      'Двушка для семьи до 14 млн ₽, интересует ипотека',
      'Ищу студию для инвестиций со сдачей в 2026 году',
      'Пришлите подборку планировок с ценами в Telegram'
    ],
    faq: [
      { q: 'Умеет ли ИИ-продавец подбирать квартиры по ипотеке?', a: 'Да, агент уточняет первый взнос, бюджет, семейную или IT-ипотеку и высылает подходящие планировки.' },
      { q: 'Как заявка попадает брокеру?', a: 'Готовая анкета с контактом и желаемым временем показа сразу создаётся в amoCRM или Битрикс24.' }
    ]
  },
  {
    id: 'algo_02',
    shortLabel: 'Аренда и брокеридж',
    name: 'Недвижимость: Аренда и брокеридж',
    description: 'Сбор требований к объектам коммерческой и жилой аренды, автоматическая фильтрация каталога и бронирование просмотров.',
    sphere: 'Строительство',
    direction: 'Услуги',
    segment: 'B2C / B2B',
    conversionLift: '+32% к просмотрам объектов',
    paybackDays: 18,
    sortOrder: 2,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Циан', 'Avito', 'amoCRM'],
    starterPrompts: [
      'Нужен офис 80 м² рядом с метро до 180 тыс ₽/мес',
      'Сдаётся ли помещение с юридическим адресом?',
      'Хочу записаться на просмотр завтра после 15:00'
    ]
  },
  {
    id: 'algo_03',
    shortLabel: 'Автодилеры и Trade-in',
    name: 'Автодилеры: Новые авто и Trade-in',
    description: 'Онлайн-оценка авто с пробегом по фото и VIN, предварительный расчет кредитных программ и запись на тест-драйв.',
    sphere: 'Транспорт',
    direction: 'Товары',
    segment: 'B2C',
    conversionLift: '+35% к записям на тест-драйв',
    paybackDays: 17,
    sortOrder: 3,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'Auto.ru', '1С Альфа-Авто', 'amoCRM'],
    starterPrompts: [
      'Хочу оценить свой авто по Trade-in на новый кроссовер',
      'Какие комплектации есть в наличии и ставка по кредиту?',
      'Запишите на тест-драйв в эту субботу'
    ]
  },
  {
    id: 'algo_04',
    slug: 'avtobiznes',
    shortLabel: 'Автосервис, ТО и ремонт',
    name: 'Автосервис, ТО и кузовной ремонт',
    description: 'Калькуляция стоимости регламентного техобслуживания и запчастей, подбор свободных окон на подъемник и напоминания.',
    sphere: 'Транспорт',
    direction: 'Услуги',
    segment: 'B2C',
    defaultEmployees: 2,
    conversionLift: '+36% к загрузке постов',
    paybackDays: 18,
    sortOrder: 4,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'Яндекс Карты', '1С Автосервис'],
    starterPrompts: [
      'BMW X5 2021, сколько стоит плановое ТО на 60 000 км?',
      'Интересует оклейка зоны риска бронеплёнкой',
      'Есть свободный подъёмник в субботу утром?'
    ]
  },
  {
    id: 'algo_05',
    slug: 'medicina',
    shortLabel: 'Стоматология и имплантация',
    name: 'Стоматология и имплантация',
    description: 'Первичный сбор симптомов, расчет стоимости комплексного лечения по прайсу и запись на осмотр к профильному врачу.',
    sphere: 'Здоровье',
    direction: 'Услуги',
    segment: 'B2C',
    department: 'Call-центр',
    deptCoeff: 0.8,
    conversionLift: '+42% к доходимости на приём',
    paybackDays: 14,
    sortOrder: 5,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'МИС МедЛок', 'YCLIENTS', 'amoCRM'],
    starterPrompts: [
      'Нужна консультация имплантолога на завтра вечером',
      'Сколько стоит КТ-снимок и первичный осмотр?',
      'Есть ли рассрочка на установку имплантов?'
    ]
  },
  {
    id: 'algo_06',
    shortLabel: 'Медицинские центры',
    name: 'Многопрофильные медицинские центры',
    description: 'Маршрутизация пациентов по специализациям, информирование о подготовке к анализам, онлайн-запись и подтверждение визита.',
    sphere: 'Здоровье',
    direction: 'Услуги',
    segment: 'B2C',
    department: 'Call-центр',
    deptCoeff: 0.8,
    conversionLift: '+39% к записям пациентов',
    paybackDays: 15,
    sortOrder: 6,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'МИС ИНФОКЛИНИКА', 'МИС МедЛок', 'Битрикс24'],
    starterPrompts: [
      'Запишите к кардиологу и на УЗИ в один день',
      'Как правильно подготовиться к сдаче анализов крови?',
      'Можно получить результаты на почту или в Telegram?'
    ]
  },
  {
    id: 'algo_07',
    shortLabel: 'Косметология и эстетика',
    name: 'Косметология и клиники эстетики',
    description: 'Подбор процедур по показаниям и типу кожи, информирование об акциях, допродажа домашнего ухода и бронь мастера.',
    sphere: 'Здоровье',
    direction: 'Услуги',
    segment: 'B2C',
    department: 'Call-центр',
    deptCoeff: 0.8,
    conversionLift: '+34% к повторным визитам',
    paybackDays: 14,
    sortOrder: 7,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'YCLIENTS', 'Instagram', 'amoCRM'],
    starterPrompts: [
      'Подберите уходовую процедуру для сухой кожи перед отпуском',
      'Какие акции действуют на лазерную эпиляцию?',
      'Есть свободное окошко к косметологу в пятницу?'
    ]
  },
  {
    id: 'algo_08',
    shortLabel: 'Онлайн-школы и EdTech',
    name: 'Онлайн-школы и EdTech платформы',
    description: 'Автоматический дожим участников после вебинара, оформление рассрочки на обучение и быстрый онбординг учеников.',
    sphere: 'Образование',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+31% к оплатам курсов',
    paybackDays: 15,
    sortOrder: 8,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'GetCourse', 'amoCRM', 'ЮKassa'],
    starterPrompts: [
      'Какая программа курса и выдаётся ли диплом?',
      'Можно оформить беспроцентную рассрочку на 12 месяцев?',
      'Пришлите запись вчерашнего вебинара и тарифы'
    ]
  },
  {
    id: 'algo_09',
    shortLabel: 'Языковые центры',
    name: 'Языковые центры и репетиторы',
    description: 'Интерактивное экспресс-тестирование уровня знаний прямо в чате и запись на бесплатный вводный урок.',
    sphere: 'Образование',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+37% к пробным урокам',
    paybackDays: 16,
    sortOrder: 9,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'AlfaCRM', 'HolliHop'],
    starterPrompts: [
      'Хочу определить свой уровень английского и выбрать группу',
      'Есть ли занятия для ребёнка 9 лет онлайн?',
      'Запишите на бесплатный пробный урок'
    ]
  },
  {
    id: 'algo_10',
    slug: 'opt-b2b',
    shortLabel: 'B2B Оптовые поставки',
    name: 'B2B Оптовые поставки сырья и материалов',
    description: 'Прием спецификаций в любом формате, расчет скидки от тоннажа и автоматическая генерация коммерческого предложения.',
    sphere: 'Производство',
    direction: 'Товары',
    segment: 'B2B',
    conversionLift: '+34% к выставленным счетам',
    paybackDays: 16,
    sortOrder: 10,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Email', '1С', 'Битрикс24', 'МойСклад'],
    starterPrompts: [
      'Нужна партия от 500 шт с доставкой в Москву на следующей неделе',
      'Пришлите оптовый прайс и условия отсрочки платежа',
      'Выставите счёт и договор на ООО по ИНН?'
    ]
  },
  {
    id: 'algo_11',
    shortLabel: 'Промышленное оборудование',
    name: 'B2B Производство промышленного оборудования',
    description: 'Инженерный конфигуратор станков и комплектующих, подготовка ТЗ и ТКП с передачей ведущему инженеру.',
    sphere: 'Производство',
    direction: 'Товары',
    segment: 'B2B',
    conversionLift: '+28% к закрытым ТКП',
    paybackDays: 20,
    sortOrder: 11,
    isPopular: false,
    integrations: ['Telegram', 'Email', '1С ERP', 'Битрикс24'],
    starterPrompts: [
      'Нужен подбор станка под производительность 400 кг/час',
      'Какой срок изготовления и условия пусконаладки?',
      'Отправьте опросный лист и технический паспорт'
    ]
  },
  {
    id: 'algo_12',
    slug: 'stroitelstvo',
    shortLabel: 'Загородные дома и коттеджи',
    name: 'Строительство загородных домов и коттеджей',
    description: 'Калькулятор стоимости фундамента, стен и кровли по типовым проектам, вызов архитектора-замерщика на участок.',
    sphere: 'Строительство',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+40% к выездам на участок',
    paybackDays: 18,
    sortOrder: 12,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'amoCRM', 'Битрикс24'],
    starterPrompts: [
      'Хочу дом 140 м² из газобетона под ключ, какая вилка цены?',
      'Работаете ли с семейной ипотекой и эскроу-счетами?',
      'Пришлите каталог типовых проектов и планировок'
    ]
  },
  {
    id: 'algo_13',
    shortLabel: 'Ремонт и отделка квартир',
    name: 'Ремонт и отделка квартир под ключ',
    description: 'Расчет ориентировочной сметы по метражу и дизайн-проекту, бронирование выезда прораба на замер объекта.',
    sphere: 'Строительство',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+36% к заявкам на замер',
    paybackDays: 17,
    sortOrder: 13,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'amoCRM'],
    starterPrompts: [
      'Квартира в новостройке 65 м², нужен ремонт комфорт-класса',
      'Сколько стоит дизайн-проект и черновые материалы?',
      'Вызовите прораба на бесплатный замер в выходные'
    ]
  },
  {
    id: 'algo_14',
    slug: 'yurist-buh',
    shortLabel: 'Юридические услуги B2B',
    name: 'Юридические услуги для бизнеса',
    description: 'Первичный аудит арбитражных и договорных рисков, подбор тарифного плана абонентского обслуживания.',
    sphere: 'Технологии',
    direction: 'Услуги',
    segment: 'B2B',
    department: 'Юридический отдел',
    deptCoeff: 1.05,
    conversionLift: '+33% к платным консультациям',
    paybackDays: 21,
    sortOrder: 14,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'Виджет сайта', 'amoCRM', 'Битрикс24'],
    starterPrompts: [
      'Нужно взыскать долг с контрагента по договору поставки',
      'Сколько стоит абонентское сопровождение ООО в месяц?',
      'Куда направить скан договора на экспресс-анализ?'
    ]
  },
  {
    id: 'algo_15',
    shortLabel: 'Банкротство физлиц',
    name: 'Банкротство физических лиц',
    description: 'Скоринг заемщика по сумме задолженности и имуществу, проверка применимости ФЗ-127 и запись на консультацию юриста.',
    sphere: 'Технологии',
    direction: 'Услуги',
    segment: 'B2C',
    department: 'Юридический отдел',
    deptCoeff: 1.0,
    conversionLift: '+41% к заключённым договорам',
    paybackDays: 15,
    sortOrder: 15,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'ВКонтакте', 'amoCRM', 'Битрикс24'],
    starterPrompts: [
      'Долг 850 тыс ₽ по кредитам, сохранится ли единственное жильё?',
      'Сколько длится процедура под ключ и есть ли рассрочка?',
      'Запишите на бесплатный разбор моей ситуации'
    ]
  },
  {
    id: 'algo_16',
    shortLabel: 'Бухгалтерия и аудит',
    name: 'Бухгалтерский аутсорсинг и аудит',
    description: 'Расчет стоимости ведения бухучета по системе налогообложения и числу сотрудников, выгрузка договора.',
    sphere: 'Технологии',
    direction: 'Услуги',
    segment: 'B2B',
    conversionLift: '+30% к заявкам на аудит',
    paybackDays: 19,
    sortOrder: 16,
    isPopular: false,
    integrations: ['Telegram', 'Email', '1С Фреш', 'Битрикс24'],
    starterPrompts: [
      'У нас ООО на УСН 6%, 8 сотрудников — сколько стоит ведение?',
      'Сможете восстановить учёт за прошлый год до проверки?',
      'Нужна консультация по оптимизации налоговой нагрузки'
    ]
  },
  {
    id: 'algo_17',
    shortLabel: 'Фитнес-клубы и спорт',
    name: 'Фитнес-клубы и спортивные центры',
    description: 'Презентация клубных карт, оформление гостевого визита, подбор персонального тренера и продажа абонементов.',
    sphere: 'Досуг',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+34% к гостевым визитам',
    paybackDays: 15,
    sortOrder: 17,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', '1С Фитнес-клуб', 'amoCRM'],
    starterPrompts: [
      'Какие есть абонементы с бассейном и спа на год?',
      'Хочу оформить пробный гостевой визит на вечер',
      'Сколько стоят персональные тренировки в пакете?'
    ]
  },
  {
    id: 'algo_18',
    shortLabel: 'Рестораны и банкеты',
    name: 'Рестораны и банкетные залы',
    description: 'Бронирование столиков, составление банкетного меню для свадеб и корпоративов с расчетом депозита.',
    sphere: 'Досуг',
    direction: 'Услуги',
    segment: 'B2C / B2B',
    conversionLift: '+29% к броням банкетов',
    paybackDays: 16,
    sortOrder: 18,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'iiko', 'r_keeper', 'Яндекс Карты'],
    starterPrompts: [
      'Нужен зал на 35 человек под корпоратив 20 декабря',
      'Какой минимальный депозит и условия по напиткам?',
      'Пришлите варианты банкетного меню в Telegram'
    ]
  },
  {
    id: 'algo_19',
    shortLabel: 'Кейтеринг и фуршеты',
    name: 'Кейтеринг и выездное обслуживание',
    description: 'Интерактивный конструктор фуршетов по количеству гостей, расчет логистики и прием предоплаты.',
    sphere: 'Досуг',
    direction: 'Услуги',
    segment: 'B2B / B2C'.includes('/') ? 'B2C / B2B' : 'B2B',
    conversionLift: '+33% к конверсии в КП',
    paybackDays: 17,
    sortOrder: 19,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'Email', 'amoCRM'],
    starterPrompts: [
      'Нужен фуршет в офис на 50 гостей на 14:00',
      'Включены ли официанты, посуда и сервировка в стоимость?',
      'Подготовьте смету на ООО с закрывающими документами'
    ]
  },
  {
    id: 'algo_20',
    shortLabel: 'Отели и глэмпинги',
    name: 'Отели, глэмпинги и базы отдыха',
    description: 'Проверка свободных дат, подбор категории коттеджа/номера, апсейл SPA-услуг и подтверждение бронирования.',
    sphere: 'Досуг',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+35% к прямым броням',
    paybackDays: 14,
    sortOrder: 20,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'TravelLine', 'Bnovo', 'amoCRM'],
    starterPrompts: [
      'Есть ли свободный домик с чаном на ближайшие выходные?',
      'Можно с собакой и включён ли завтрак в тариф?',
      'Сколько стоит бронь для 4 взрослых на двое суток?'
    ]
  },
  {
    id: 'algo_21',
    shortLabel: 'Турагентства и туры',
    name: 'Турагентства и авторские туры',
    description: 'Квалификация туристов по направлениям, сезону и бюджету, автоматическая отправка персональной подборки отелей.',
    sphere: 'Досуг',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+31% к заявкам на подбор',
    paybackDays: 16,
    sortOrder: 21,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'U-ON.Travel', 'amoCRM'],
    starterPrompts: [
      'Подберите тур на двоих в Турцию или ОАЭ в мае до 220 тыс ₽',
      'Нужен отель 5* с хорошим пляжем и всё включено',
      'Пришлите 3 лучших варианта вылета из моего города'
    ]
  },
  {
    id: 'algo_22',
    slug: 'ecommerce',
    shortLabel: 'Одежда и обувь (ритейл)',
    name: 'Интернет-магазин одежды и обуви',
    description: 'Подбор размера по параметрам, демонстрация капсульных образов, оформление заказа и информирование о трек-номере.',
    sphere: 'Торговля',
    direction: 'Товары',
    segment: 'B2C',
    defaultEmployees: 2,
    conversionLift: '+29% к среднему чеку',
    paybackDays: 15,
    sortOrder: 22,
    isPopular: true,
    integrations: ['Виджет сайта', 'Telegram', 'WhatsApp', 'ВКонтакте', 'RetailCRM', 'МойСклад'],
    starterPrompts: [
      'Какой размер подойдёт на рост 176 см и вес 68 кг?',
      'Есть ли доставка СДЭК с примеркой перед оплатой?',
      'Соберите образ к этим кроссовкам'
    ]
  },
  {
    id: 'algo_23',
    shortLabel: 'Электроника и техника',
    name: 'Интернет-магазин электроники и техники',
    description: 'Сравнение характеристик гаджетов, подбор совместимых аксессуаров и оформление гарантии.',
    sphere: 'Торговля',
    direction: 'Товары',
    segment: 'B2C',
    conversionLift: '+27% к допродажам аксессуаров',
    paybackDays: 16,
    sortOrder: 23,
    isPopular: false,
    integrations: ['Telegram', 'Виджет сайта', 'RetailCRM', 'МойСклад'],
    starterPrompts: [
      'Сравните 2 модели ноутбуков для монтажа видео до 120 тыс ₽',
      'Есть ли официальная гарантия и оплата долями?',
      'Когда доставите заказ по городу?'
    ]
  },
  {
    id: 'algo_24',
    shortLabel: 'Мебель на заказ',
    name: 'Мебельное производство на заказ',
    description: 'Опросник по размерам кухни или шкафа-купе, предварительный расчет стоимости и вызов дизайнера-замерщика.',
    sphere: 'Производство',
    direction: 'Товары',
    segment: 'B2C',
    conversionLift: '+38% к замерам мебели',
    paybackDays: 17,
    sortOrder: 24,
    isPopular: true,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'ВКонтакте', 'amoCRM'],
    starterPrompts: [
      'Посчитайте прямую кухню 3.2 метра из эмали до потолка',
      'Сколько времени занимает изготовление и монтаж?',
      'Пришлите примеры работ и запишите замерщика'
    ]
  },
  {
    id: 'algo_25',
    shortLabel: 'Окна и остекление',
    name: 'Окна, остекление балконов и фасадов',
    description: 'Экспресс-калькулятор профилей и стеклопакетов, согласование даты и времени бесплатного замера.',
    sphere: 'Строительство',
    direction: 'Услуги',
    segment: 'B2C',
    conversionLift: '+33% к бесплатным замерам',
    paybackDays: 18,
    sortOrder: 25,
    isPopular: false,
    integrations: ['Telegram', 'WhatsApp', 'Avito', 'Битрикс24'],
    starterPrompts: [
      'Нужно тёплое остекление лоджии 4 метра под ключ',
      'Какой профиль лучше выбрать — Rehau или Veka?',
      'Когда может приехать инженер на замер?'
    ]
  }
];
