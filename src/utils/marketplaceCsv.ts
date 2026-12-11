import { MarketplaceItem, ProductVariant, ProductTab } from '@/types';

export function extractCategoriesFromItems(items: MarketplaceItem[]): string[] {
  const set = new Set<string>();
  items.forEach((item) => {
    if (item?.category && item.category.trim()) {
      set.add(item.category.trim());
    }
  });
  return ['Все', ...Array.from(set)];
}

export function parseTabCell(raw: string, defaultName: string = 'Описание'): ProductTab {
  if (!raw) return { title: defaultName, content: '' };
  let content = raw.trim();
  let title = defaultName;

  const infoMatch = content.match(/^info\|#\|([^|#]+)\|#\|([\s\S]*)$/i);
  if (infoMatch) {
    title = infoMatch[1].trim();
    content = infoMatch[2].trim();
  }

  content = content.replace(/info\|#\|[^|#]+\|#\|/gi, '').trim();
  title = title.replace(/info\|#\|/gi, '').replace(/\|#\|/gi, '').trim();

  if (/^тариф/i.test(title)) title = 'Тарифы и возможности';
  else if (/^описан/i.test(title)) title = 'Описание и функционал';
  else if (/^опци/i.test(title)) title = 'Опции и интеграции';

  return { title: title || defaultName, content };
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const firstLine = text.split(/\r?\n/)[0] || '';
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  let delimiter = ',';
  if (tabCount > semicolonCount && tabCount > commaCount) delimiter = '\t';
  else if (semicolonCount >= commaCount && semicolonCount > 0) delimiter = ';';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        currentCell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      currentRow.push(currentCell.trim().replace(/^"|"$/g, ''));
      currentCell = '';
    } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      currentRow.push(currentCell.trim().replace(/^"|"$/g, ''));
      currentCell = '';
      if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
      currentRow = [];
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim().replace(/^"|"$/g, ''));
    if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
  }
  return rows;
}

export function parseCsvContent(csvText: string): MarketplaceItem[] {
  const allRows = parseCsvRows(csvText || '');
  if (allRows.length <= 1) return [];

  const headers = allRows[0].map((h) => h.toLowerCase().trim());
  const getColIndex = (regex: RegExp) => headers.findIndex((h) => regex.test(h));

  const uidIdx = getColIndex(/^tilda\s*uid/i);
  const parentUidIdx = getColIndex(/^parent\s*uid/i);
  const brandIdx = getColIndex(/^brand/i);
  const skuIdx = getColIndex(/^sku/i);
  const catIdx = getColIndex(/^category/i);
  const titleIdx = getColIndex(/^title|^name|^название/i);
  const descIdx = getColIndex(/^description|^описание/i);
  const textIdx = getColIndex(/^text|^текст|^html/i);
  const photoIdx = getColIndex(/^photo|^image|^фото|^картинка/i);
  const priceIdx = getColIndex(/^price$|^цена$/i);
  const oldPriceIdx = getColIndex(/^price\s*old|^старая\s*цена/i);
  const editionsIdx = getColIndex(/^editions|^модификац/i);
  const modTextIdx = getColIndex(/^modifications|^опции/i);
  const lengthIdx = getColIndex(/^length/i);
  const seoTitleIdx = getColIndex(/^seo\s*title/i);
  const seoDescrIdx = getColIndex(/^seo\s*descr/i);
  const seoKeywordsIdx = getColIndex(/^seo\s*keywords/i);
  const fbTitleIdx = getColIndex(/^fb\s*title/i);
  const fbDescrIdx = getColIndex(/^fb\s*descr/i);
  const urlIdx = getColIndex(/^url|^ссылка/i);

  const tabCols: { idx: number; name: string }[] = [];
  allRows[0].forEach((h, idx) => {
    if (/^tabs?:/i.test(h) || /^вкладка/i.test(h) || /^таб:/i.test(h)) {
      tabCols.push({ idx, name: h.replace(/^tabs?:\s*|^вкладка\s*|^таб:\s*/i, '').trim() });
    }
  });

  const items: MarketplaceItem[] = [];
  let currentParent: MarketplaceItem | null = null;

  for (let i = 1; i < allRows.length; i++) {
    const row = allRows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;
    const getVal = (idx: number) => (idx >= 0 && row[idx] ? row[idx].trim() : '');

    const uid = getVal(uidIdx);
    const parentUid = getVal(parentUidIdx);
    const brand = getVal(brandIdx);
    const sku = getVal(skuIdx);
    const category = getVal(catIdx);
    const title = getVal(titleIdx);
    const desc = getVal(descIdx);
    const textHtml = getVal(textIdx);
    const photo = getVal(photoIdx);
    const price = parseFloat(getVal(priceIdx).replace(/[^\d.]/g, '')) || 0;
    const oldPriceStr = getVal(oldPriceIdx).replace(/[^\d.]/g, '');
    const oldPrice = oldPriceStr ? parseFloat(oldPriceStr) : undefined;
    const editions = getVal(editionsIdx);
    const modText = getVal(modTextIdx);
    const lengthVal = getVal(lengthIdx);
    const seoTitle = getVal(seoTitleIdx);
    const seoDescr = getVal(seoDescrIdx);
    const seoKeywords = getVal(seoKeywordsIdx);
    const fbTitle = getVal(fbTitleIdx);
    const fbDescr = getVal(fbDescrIdx);
    const rowUrl = getVal(urlIdx);

    const hasTariffInEditions = /тариф:/i.test(editions);
    const hasParentPrefix =
      currentParent && title && title.toLowerCase().startsWith(currentParent.name.toLowerCase() + ' - ');
    const isChild = Boolean(
      currentParent &&
        (hasTariffInEditions ||
          hasParentPrefix ||
          (!category && (price > 0 || sku)) ||
          (lengthVal && currentParent.tildaUid && lengthVal === currentParent.tildaUid) ||
          (parentUid && currentParent.tildaUid && parentUid === currentParent.tildaUid))
    );

    if (!isChild) {
      const cleanDesc = (desc || '').replace(/<[^>]*>?/gm, '').trim();
      const mainTitle = title || `ИИ-Решение ${i}`;
      const itemId = uid || sku || `item-${i}-${Date.now()}`;
      const tabs: ProductTab[] = [];

      tabCols.forEach(({ idx, name }) => {
        const raw = row[idx];
        if (raw && raw.trim() && !raw.includes('=+')) {
          let defName = name || 'Описание';
          if (name === '1' || name.toLowerCase().includes('тариф')) defName = 'Тарифы и возможности';
          else if (name === '2' || name.toLowerCase().includes('описан')) defName = 'Описание и функционал';
          else if (name === '3' || name.toLowerCase().includes('опци')) defName = 'Опции и интеграции';
          const parsedTab = parseTabCell(raw, defName);
          if (parsedTab.content) tabs.push(parsedTab);
        }
      });

      const newItem: MarketplaceItem = {
        id: itemId,
        tildaUid: uid || itemId,
        sku: sku || undefined,
        brand: brand || 'SAV AI',
        name: mainTitle,
        category: category || 'SAV Торговля',
        niche: desc || 'Автоматизация продаж и консультации 24/7',
        shortDescription: cleanDesc.slice(0, 160) + (cleanDesc.length > 160 ? '...' : ''),
        fullDescription: cleanDesc || 'Готовый интеллектуальный консультант для вашего бизнеса.',
        textHtml: textHtml || undefined,
        modificationsText: modText || undefined,
        price: price || 3600,
        maxPrice: 57600,
        period: 'руб',
        imageUrl: photo || 'https://static.tildacdn.com/stor3230-3239-4336-a663-646662353539/91136143.png',
        demoUrl: 'https://t.me/SAVPartnerBot',
        url: rowUrl || undefined,
        seoTitle: seoTitle || `${mainTitle} — Готовое решение для продаж | SAV AI`,
        seoDescr: seoDescr || cleanDesc.slice(0, 160),
        seoKeywords: seoKeywords || undefined,
        fbTitle: fbTitle || undefined,
        fbDescr: fbDescr || undefined,
        features: [
          'Круглосуточная консультация клиентов 24/7',
          'Индивидуальная адаптация под ваш ассортимент',
          'Быстрая интеграция с CRM и мессенджерами',
          'Работа со сложными возражениями и расчет цен'
        ],
        integrations: ['Telegram', 'WhatsApp', 'Чат на сайт', 'amoCRM', 'Битрикс24'],
        isPopular: true,
        rating: 4.9,
        salesCount: 120,
        setupTime: '2 часа',
        tabs,
        variants: []
      };
      items.push(newItem);
      currentParent = newItem;
    } else if (currentParent) {
      let tariffName = '';
      let categoryOption = '';
      let segmentOption = '';
      const extraTags: string[] = [];

      if (editions) {
        editions
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((p) => {
            const [k, v] = p.split(':').map((s) => s.trim());
            if (k && v) {
              const kLow = k.toLowerCase();
              if (kLow === 'тариф') tariffName = v;
              else if (kLow === 'категория') {
                categoryOption = v;
                extraTags.push(v);
              } else if (kLow === 'сегмент') {
                segmentOption = v;
                extraTags.push(v);
              } else extraTags.push(`${k}: ${v}`);
            }
          });
      }

      if (!tariffName && title) {
        const m = title.match(/(Лайт|Эконом|Стандарт|Премиум|VIP|Базовый|Продвинутый|Максимальный)/i);
        tariffName = m ? m[1] : title.split(' - ')[1] || title;
      }

      const variantPrice = price || currentParent.price || 3600;
      const variantObj: ProductVariant = {
        id: uid || sku || `var-${currentParent.id}-${(currentParent.variants?.length || 0) + 1}`,
        tildaUid: uid,
        parentUid: parentUid || currentParent.tildaUid || currentParent.id,
        sku: sku || undefined,
        tariff: tariffName || undefined,
        categoryOption: categoryOption || undefined,
        segmentOption: segmentOption || undefined,
        name: tariffName ? `Тариф: ${tariffName}` : title || `Вариант ${(currentParent.variants?.length || 0) + 1}`,
        subtitle: extraTags.length > 0 ? extraTags.join(' • ') : editions || undefined,
        price: variantPrice,
        oldPrice: oldPrice || variantPrice * 5,
        editions: editions || undefined,
        imageUrl: photo || currentParent.imageUrl,
        url: rowUrl || undefined
      };
      currentParent.variants = [...(currentParent.variants || []), variantObj];
    }
  }

  return items;
}

/**
 * Escapes a cell value for standard RFC 4180 CSV
 */
function escapeCsvCell(value: any): string {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  if (
    stringValue.includes(',') ||
    stringValue.includes(';') ||
    stringValue.includes('\n') ||
    stringValue.includes('\r') ||
    stringValue.includes('"')
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

/**
 * Exports products array into full standard Tilda / SAV AI CSV format
 */
export function exportProductsToCsv(products: any[]): string {
  const headers = [
    'Tilda UID',
    'Parent UID',
    'Brand',
    'SKU',
    'Category',
    'Title',
    'Description',
    'Text',
    'Photo',
    'Price',
    'Price Old',
    'Editions',
    'Modifications',
    'External ID',
    'SEO Title',
    'SEO Description',
    'SEO Keywords',
    'FB Title',
    'FB Description',
    'URL',
    'Tab:Тарифы',
    'Tab:Описание',
    'Tab:Опции'
  ];

  const rows: string[][] = [headers];

  products.forEach((p) => {
    const parentUid = p.tilda_uid || p.tildaUid || p.id || '';
    const brand = p.brand || 'SAV AI';
    const sku = p.sku || '';
    const category = p.category || 'SAV Торговля';
    const title = p.name || '';
    const desc = p.short_description || p.shortDescription || p.niche || '';
    const text = p.text_html || p.textHtml || p.full_description || p.fullDescription || '';
    const photo = p.image_url || p.imageUrl || '';
    const price = p.price || 0;
    const maxPrice = p.max_price || p.maxPrice || 0;
    const modText = p.modifications_text || p.modificationsText || '';
    const extId = p.id || '';
    const seoTitle = p.seo_title || p.seoTitle || '';
    const seoDescr = p.seo_descr || p.seoDescr || '';
    const seoKeywords = p.seo_keywords || p.seoKeywords || '';
    const fbTitle = p.fb_title || p.fbTitle || '';
    const fbDescr = p.fb_descr || p.fbDescr || '';
    const url = p.url || '';

    // Parse tabs
    let tabsArr: ProductTab[] = [];
    if (typeof p.tabs === 'string') {
      try {
        tabsArr = JSON.parse(p.tabs);
      } catch (_) {
        tabsArr = [];
      }
    } else if (Array.isArray(p.tabs)) {
      tabsArr = p.tabs;
    }

    const tabTariffs = tabsArr.find((t) => t.title?.toLowerCase().includes('тариф'))?.content || '';
    const tabDesc = tabsArr.find((t) => t.title?.toLowerCase().includes('описан'))?.content || '';
    const tabOptions = tabsArr.find((t) => t.title?.toLowerCase().includes('опци'))?.content || '';

    // 1. Parent Row
    rows.push([
      parentUid,
      '', // Parent UID is empty for main product
      brand,
      sku,
      category,
      title,
      desc,
      text,
      photo,
      String(price),
      maxPrice > price ? String(maxPrice) : '',
      '',
      modText,
      extId,
      seoTitle,
      seoDescr,
      seoKeywords,
      fbTitle,
      fbDescr,
      url,
      tabTariffs ? `Тарифы:${tabTariffs}` : '',
      tabDesc ? `Описание:${tabDesc}` : '',
      tabOptions ? `Опции:${tabOptions}` : ''
    ]);

    // 2. Variants Rows
    let variantsArr: ProductVariant[] = [];
    if (typeof p.variants === 'string') {
      try {
        variantsArr = JSON.parse(p.variants);
      } catch (_) {
        variantsArr = [];
      }
    } else if (Array.isArray(p.variants)) {
      variantsArr = p.variants;
    }

    variantsArr.forEach((v) => {
      const vUid = v.tildaUid || v.id || `var_${parentUid}_${Math.random().toString(36).substring(2, 6)}`;
      const vSku = v.sku || '';
      const vTitle = v.name ? `${title} - ${v.name.replace(/^Тариф:\s*/i, '')}` : `${title} - Вариант`;
      const vEditions = v.editions || (v.tariff ? `Тариф:${v.tariff}` : '');
      const vPrice = v.price || price;
      const vOldPrice = v.oldPrice || '';
      const vPhoto = v.imageUrl || photo;

      rows.push([
        vUid,
        parentUid, // Links to parent UID
        brand,
        vSku,
        category,
        vTitle,
        '',
        '',
        vPhoto,
        String(vPrice),
        vOldPrice ? String(vOldPrice) : '',
        vEditions,
        '',
        vUid,
        '',
        '',
        '',
        '',
        '',
        v.url || '',
        '',
        '',
        ''
      ]);
    });
  });

  const csvLines = rows.map((row) => row.map(escapeCsvCell).join(';'));
  return '\uFEFF' + csvLines.join('\r\n');
}

/**
 * Generates a clean sample CSV template with standard columns and examples
 */
export function generateSampleCsvTemplate(): string {
  const sampleProducts = [
    {
      id: '840361468312',
      tildaUid: '840361468312',
      sku: 'SAV-SHOES-01',
      brand: 'SAV AI',
      name: 'ИИ Продавец Обуви',
      category: 'SAV Торговля',
      shortDescription: 'Автоматизируйте продажи обуви с ИИ-ботом: консультации, подбор моделей, обработка заявок 24/7.',
      fullDescription: 'Универсальный цифровой консультант для магазинов обуви. Подбор размера по длине стопы и прием заказов.',
      price: 3600,
      maxPrice: 57600,
      imageUrl: 'https://static.tildacdn.com/stor3230-3239-4336-a663-646662353539/91136143.png',
      url: 'http://savbot.ru/tproduct/840361468312-ii-prodavets-obuvi',
      seoTitle: 'ИИ Продавец Обуви — Автоматизация продаж в ритейле | SAV AI',
      seoDescr: 'Готовый интеллектуальный консультант для обувных магазинов.',
      seoKeywords: 'ии продавец обуви, бот для обувного магазина',
      tabs: [
        { title: 'Тарифы', content: '<strong>Тариф Лайт</strong>: 3 600 руб/мес<br /><strong>Тариф Стандарт</strong>: 14 400 руб/мес' },
        { title: 'Описание', content: 'Консультации, подбор размера, оформление заявок 24/7.' }
      ],
      variants: [
        { id: 'var_shoes_1', tildaUid: 'var_shoes_1', sku: '20001', name: 'Тариф: Лайт', tariff: 'Лайт', price: 3600, editions: 'Тариф:Лайт;Категория:Товары;Сегмент:B2C' },
        { id: 'var_shoes_2', tildaUid: 'var_shoes_2', sku: '20003', name: 'Тариф: Стандарт', tariff: 'Стандарт', price: 14400, editions: 'Тариф:Стандарт;Категория:Товары;Сегмент:B2C' }
      ]
    },
    {
      id: '796673995232',
      tildaUid: '796673995232',
      sku: 'SAV-CLOTHES-01',
      brand: 'SAV AI',
      name: 'ИИ Продавец Одежды',
      category: 'SAV Торговля',
      shortDescription: 'Автоматизируйте продажи одежды: умный подбор образов, размеров по параметрам и оформление заказов 24/7.',
      fullDescription: 'Интеллектуальный помощник для магазинов одежды и брендов. Круглосуточно консультирует покупателей.',
      price: 3600,
      maxPrice: 57600,
      imageUrl: 'https://static.tildacdn.com/stor3661-3033-4264-a163-313239356439/34914426.png',
      url: 'http://savbot.ru/tproduct/796673995232-ii-prodavets-odezhdi',
      seoTitle: 'ИИ Продавец Одежды — Умный консультант | SAV AI',
      seoDescr: 'Автоматизация продаж одежды с помощью ИИ 24/7.',
      seoKeywords: 'ии продавец одежды, бот для магазина одежды',
      tabs: [
        { title: 'Тарифы', content: '<strong>Тариф Лайт</strong>: 3 600 руб/мес<br /><strong>Тариф Премиум</strong>: 28 800 руб/мес' }
      ],
      variants: [
        { id: 'var_cloth_1', tildaUid: 'var_cloth_1', sku: '30001', name: 'Тариф: Лайт', tariff: 'Лайт', price: 3600, editions: 'Тариф:Лайт;Категория:Товары;Сегмент:B2C' }
      ]
    }
  ];

  return exportProductsToCsv(sampleProducts);
}

/**
 * Triggers client-side browser download for a CSV string
 */
export function downloadCsvBlob(csvContent: string, filename: string = 'sav_marketplace_products.csv') {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
