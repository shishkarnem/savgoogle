import { runSql } from '../db/database';

export interface SavClientSyncInput {
  id: string;
  fullName?: string | null;
  company?: string | null;
  project?: string | null;
  projectCode?: string | null;
  product?: string | null;
  city?: string | null;
  channel?: string | null;
  messenger?: string | null;
  telegramUsername?: string | null;
  telegramId?: string | number | null;
  contactValue?: string | null;
  email?: string | null;
  department?: string | null;
  employeeCount?: string | number | null;
  averageSalary?: string | number | null;
  functionality?: string | null;
  kpText?: string | null;
  savCost?: string | number | null;
  softwarePrice?: string | number | null;
  discountedPrice?: string | number | null;
  service?: string | null;
  tariff?: string | null;
  payback?: string | null;
  selectedExpert?: string | null;
  expertName?: string | null;
  expertPseudonym?: string | null;
  expertChatId?: string | number | null;
  promo?: string | null;
  partnerCode?: string | null;
  partnerName?: string | null;
  partnerChatId?: string | number | null;
  pdfUrl?: string | null;
  imageUrl?: string | null;
  comment?: string | null;
  clientDescription?: string | null;
  lastMessage?: string | null;
  status?: string | null;
  isCalculator?: boolean;
  isExpertSelection?: boolean;
  isTariff?: boolean;
  syncCrmTable?: boolean;
}

const cleanStr = (val: unknown, maxLen = 4000): string | null => {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  if (!s) return null;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
};

const normalizeTgHandle = (raw?: string | null): string | null => {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s === 'не указан' || s === '—') return null;
  return s.startsWith('@') ? s : s.includes('t.me/') ? `@${s.split('t.me/')[1].split(/[/?#]/)[0]}` : `@${s.replace(/^@+/, '')}`;
};

export async function upsertSavClientRecord(input: SavClientSyncInput): Promise<void> {
  const id = cleanStr(input.id, 120) || `cli_${Date.now()}`;
  const fullName = cleanStr(input.fullName, 240) || 'Клиент платформы';
  const company = cleanStr(input.company, 240);
  const project = cleanStr(input.project || company || input.product, 240);
  const product = cleanStr(input.product || project, 240);
  const city = cleanStr(input.city, 120);
  const channel = cleanStr(input.channel, 60) || 'Telegram';
  const messenger = cleanStr(input.messenger || channel, 60) || 'Telegram';

  const tgHandle = normalizeTgHandle(input.telegramUsername);
  const rawTgId = input.telegramId !== undefined && input.telegramId !== null ? String(input.telegramId).trim() : '';
  const cleanTgId = rawTgId && rawTgId !== 'не указан' && rawTgId !== 'Гость' && rawTgId !== '0' ? rawTgId : null;

  const costStr = input.savCost !== undefined && input.savCost !== null && Number(input.savCost) > 0
    ? String(Math.round(Number(input.savCost)))
    : null;
  const softwareStr = input.softwarePrice !== undefined && input.softwarePrice !== null && Number(input.softwarePrice) > 0
    ? String(Math.round(Number(input.softwarePrice)))
    : costStr;
  const discStr = input.discountedPrice !== undefined && input.discountedPrice !== null && Number(input.discountedPrice) > 0
    ? String(Math.round(Number(input.discountedPrice)))
    : costStr;

  const empStr = input.employeeCount !== undefined && input.employeeCount !== null && String(input.employeeCount).trim()
    ? String(input.employeeCount).trim()
    : null;
  const salStr = input.averageSalary !== undefined && input.averageSalary !== null && String(input.averageSalary).trim()
    ? String(input.averageSalary).trim()
    : null;

  const status = cleanStr(input.status, 60) || (input.isCalculator ? 'Расчет' : input.isExpertSelection ? 'Подбор Эксперта' : 'Тариф');
  const expertName = cleanStr(input.expertName || input.selectedExpert, 200);
  const expertPseudo = cleanStr(input.expertPseudonym || expertName, 200);
  const kpSummaryText = cleanStr(
    input.kpText ||
      [
        input.pdfUrl ? `КП PDF: ${input.pdfUrl}` : '',
        input.imageUrl ? `Изображение: ${input.imageUrl}` : '',
        input.functionality || ''
      ]
        .filter(Boolean)
        .join('\n\n'),
    12000
  );

  const planOrImage = cleanStr(input.pdfUrl || input.imageUrl, 1000);
  const lastMsg = cleanStr(input.lastMessage || `Новая заявка (${status}): ${project || product || fullName}`, 500);
  const nowIso = new Date().toISOString();

  await runSql(
    `INSERT INTO sav_clients (
      id, full_name, fio, company, project, project_code, product, city,
      channel, messenger, telegram_client, client_telegram, telegram_id, chat_id, email,
      department, employees_count, avg_salary, functionality, kp_text, text_kp,
      sav_cost, software_price, sum, discounted_price, service, tariff, payback,
      selected_expert, expert_name, expert_pseudonym, expert_chat_id,
      promo, partner_code, partner_name, partner_chat_id,
      project_plan_url, comment, client_description, last_message, status,
      calculator_date, tariff_date, expert_date, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT (id) DO UPDATE SET
      full_name = COALESCE(EXCLUDED.full_name, sav_clients.full_name),
      fio = COALESCE(EXCLUDED.fio, sav_clients.fio),
      company = COALESCE(EXCLUDED.company, sav_clients.company),
      project = COALESCE(EXCLUDED.project, sav_clients.project),
      product = COALESCE(EXCLUDED.product, sav_clients.product),
      city = COALESCE(EXCLUDED.city, sav_clients.city),
      channel = COALESCE(EXCLUDED.channel, sav_clients.channel),
      telegram_client = COALESCE(EXCLUDED.telegram_client, sav_clients.telegram_client),
      client_telegram = COALESCE(EXCLUDED.client_telegram, sav_clients.client_telegram),
      telegram_id = COALESCE(EXCLUDED.telegram_id, sav_clients.telegram_id),
      department = COALESCE(EXCLUDED.department, sav_clients.department),
      employees_count = COALESCE(EXCLUDED.employees_count, sav_clients.employees_count),
      avg_salary = COALESCE(EXCLUDED.avg_salary, sav_clients.avg_salary),
      functionality = COALESCE(EXCLUDED.functionality, sav_clients.functionality),
      kp_text = COALESCE(EXCLUDED.kp_text, sav_clients.kp_text),
      text_kp = COALESCE(EXCLUDED.text_kp, sav_clients.text_kp),
      sav_cost = COALESCE(EXCLUDED.sav_cost, sav_clients.sav_cost),
      software_price = COALESCE(EXCLUDED.software_price, sav_clients.software_price),
      sum = COALESCE(EXCLUDED.sum, sav_clients.sum),
      discounted_price = COALESCE(EXCLUDED.discounted_price, sav_clients.discounted_price),
      tariff = COALESCE(EXCLUDED.tariff, sav_clients.tariff),
      payback = COALESCE(EXCLUDED.payback, sav_clients.payback),
      selected_expert = COALESCE(EXCLUDED.selected_expert, sav_clients.selected_expert),
      expert_name = COALESCE(EXCLUDED.expert_name, sav_clients.expert_name),
      expert_pseudonym = COALESCE(EXCLUDED.expert_pseudonym, sav_clients.expert_pseudonym),
      project_plan_url = COALESCE(EXCLUDED.project_plan_url, sav_clients.project_plan_url),
      comment = COALESCE(EXCLUDED.comment, sav_clients.comment),
      client_description = COALESCE(EXCLUDED.client_description, sav_clients.client_description),
      last_message = COALESCE(EXCLUDED.last_message, sav_clients.last_message),
      status = COALESCE(EXCLUDED.status, sav_clients.status),
      updated_at = CURRENT_TIMESTAMP`,
    [
      id,
      fullName,
      fullName,
      company,
      project,
      cleanStr(input.projectCode, 60),
      product,
      city,
      channel,
      messenger,
      tgHandle || cleanStr(input.contactValue, 120),
      tgHandle || cleanStr(input.contactValue, 120),
      cleanTgId,
      cleanTgId,
      cleanStr(input.email, 180),
      cleanStr(input.department, 120),
      empStr,
      salStr,
      cleanStr(input.functionality, 8000),
      kpSummaryText,
      kpSummaryText,
      costStr,
      softwareStr,
      costStr,
      discStr,
      cleanStr(input.service, 120),
      cleanStr(input.tariff, 120),
      cleanStr(input.payback, 120),
      cleanStr(input.selectedExpert, 200),
      expertName,
      expertPseudo,
      input.expertChatId ? String(input.expertChatId).trim() : null,
      cleanStr(input.promo, 80),
      cleanStr(input.partnerCode, 80),
      cleanStr(input.partnerName, 160),
      input.partnerChatId ? String(input.partnerChatId).trim() : null,
      planOrImage,
      cleanStr(input.comment, 2000),
      cleanStr(input.clientDescription, 2000),
      lastMsg,
      status,
      input.isCalculator ? nowIso : null,
      input.isTariff ? nowIso : null,
      input.isExpertSelection ? nowIso : null
    ]
  ).catch((err) => {
    console.warn('[CRM sav_clients sync warning]', err?.message || err);
  });

  if (input.syncCrmTable) {
    await runSql(
      `INSERT INTO crm (
        id, fio, telegram, telegram_id, channel, chat_id, fio_code_tg, comment, promo, partner_code, status, last_message, progress, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP, status = EXCLUDED.status, last_message = EXCLUDED.last_message`,
      [
        id,
        fullName,
        tgHandle || cleanStr(input.contactValue, 120) || 'не указан',
        cleanTgId,
        channel,
        cleanTgId,
        `${fullName} [${input.promo || 'Прямой'}]`,
        cleanStr(input.comment || `${project || ''} • ${input.contactValue || ''}`, 1000),
        cleanStr(input.promo, 80),
        cleanStr(input.partnerCode || input.promo, 80),
        status,
        lastMsg,
        status
      ]
    ).catch((err) => {
      console.warn('[CRM table sync warning]', err?.message || err);
    });
  }
}
