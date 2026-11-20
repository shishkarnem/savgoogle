import React, { useState } from 'react';
import { Check, Edit2 } from 'lucide-react';

export type AdminTab =
  | 'CRM'
  | 'LEADS'
  | 'PARTNERS'
  | 'LOGS'
  | 'BROADCAST'
  | 'HISTORY'
  | 'REMINDERS'
  | 'AUTOPILOT'
  | 'RULES'
  | 'MAP'
  | 'LAWS'
  | 'SITE_TEXT'
  | 'KNOWLEDGE'
  | 'CONTRACTS'
  | 'STATUS_CONFIG'
  | 'AI_SETTINGS'
  | 'CONTRACTS_DATA';

export const TAB_LABELS: Record<string, string> = {
  CRM: 'База CRM',
  LEADS: 'Лиды и заявки',
  PARTNERS: 'Партнеры',
  LOGS: 'Системные логи',
  BROADCAST: 'Рассылка сообщений',
  HISTORY: 'История рассылок',
  REMINDERS: 'Авто-напоминания',
  AUTOPILOT: 'Мем-Автопилот (7:00)',
  RULES: 'Управление доступом',
  MAP: 'Карта присутствия',
  LAWS: 'Конституция и законы',
  SITE_TEXT: 'Тексты интерфейса',
  KNOWLEDGE: 'База знаний и промпты',
  CONTRACTS: 'Шаблоны договоров',
  STATUS_CONFIG: 'Конфигурация статусов',
  AI_SETTINGS: 'Настройки ИИ',
};

export interface ColumnDef {
  key: string;
  label: string;
  width: number;
  type?: 'text' | 'number' | 'status' | 'date';
  visible: boolean;
}

export const ALL_PAGES = ['home', 'immigration', 'constitution', 'profile', 'admin', 'library', 'treasury', 'ai_assistant'];

export const PAGE_LABELS: Record<string, string> = {
  home: 'Главная',
  immigration: 'Иммиграция',
  constitution: 'Конституция',
  profile: 'Профиль',
  admin: 'Штаб',
  library: 'Библиотека',
  treasury: 'Казна',
  ai_assistant: 'ИИ-Ассистент',
};

export type ButtonStyle = 'default' | 'primary' | 'success' | 'danger';

export const BUTTON_STYLE_COLORS: Record<ButtonStyle, string> = {
  default: 'liquid-bubble-secondary text-zinc-200 border border-white/10',
  primary: 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300',
  success: 'liquid-bubble-secondary text-amber-300 border border-amber-400/35',
  danger: 'liquid-bubble-secondary text-zinc-300 border border-white/20',
};

export interface EnhancedInlineButton {
  text: string;
  type: 'url' | 'callback' | 'webapp';
  value: string;
  style: ButtonStyle;
  row: number;
}

export function parseInlineButtons(text: string): { cleanText: string; buttons: EnhancedInlineButton[] } {
  const buttons: EnhancedInlineButton[] = [];
  const cleanText = text
    .replace(/##INLINE:([\s\S]*?)##/g, (_, content) => {
      const rowsRaw = content.trim();
      const rows: string[] = rowsRaw.includes('], [') ? rowsRaw.split(/\],\s*\[/) : [rowsRaw];
      rows.forEach((rowContent: string, rowIdx: number) => {
        const cleaned = rowContent.replace(/^\[/, '').replace(/\]$/, '');
        const cols = cleaned.split(';');
        cols.forEach((col: string) => {
          let trimmed = col.trim();
          if (!trimmed) return;
          let style: ButtonStyle = 'default';
          if (trimmed.startsWith('🔵')) {
            style = 'primary';
            trimmed = trimmed.replace(/^🔵\s*/, '');
          } else if (trimmed.startsWith('🟢')) {
            style = 'success';
            trimmed = trimmed.replace(/^🟢\s*/, '');
          } else if (trimmed.startsWith('🔴')) {
            style = 'danger';
            trimmed = trimmed.replace(/^🔴\s*/, '');
          }
          const urlMatch = trimmed.match(/^(.+?)\s*\(url:(.+?)\)$/);
          const webappMatch = trimmed.match(/^(.+?)\s*\(webapp:(.+?)\)$/);
          if (urlMatch) {
            buttons.push({ text: urlMatch[1].trim(), type: 'url', value: urlMatch[2].trim(), style, row: rowIdx });
          } else if (webappMatch) {
            buttons.push({ text: webappMatch[1].trim(), type: 'webapp', value: webappMatch[2].trim(), style, row: rowIdx });
          } else {
            buttons.push({ text: trimmed, type: 'callback', value: trimmed, style, row: rowIdx });
          }
        });
      });
      return '';
    })
    .trim();
  return { cleanText, buttons };
}

export function splitMessages(text: string): string[] {
  return text
    .split(/✂️✂️✂️|::/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseAllowedPages(val: any): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    }
    if (trimmed.includes(',')) {
      return trimmed
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
    }
    return [trimmed];
  }
  return [];
}

export function replaceMacros(text: string, userData: Record<string, any>): string {
  return text.replace(/\{(\w+)\}/g, (_, key) => {
    return userData[key] !== undefined ? String(userData[key]) : `{${key}}`;
  });
}

export const INITIAL_COLS: Record<string, ColumnDef[]> = {
  CRM: [
    { key: 'created_at', label: 'Дата', width: 140, visible: true },
    { key: 'fio', label: 'ФИО', width: 180, visible: true },
    { key: 'telegram', label: 'Телеграм', width: 140, visible: true },
    { key: 'status', label: 'Статус', width: 120, visible: true, type: 'status' },
    { key: 'progress', label: 'Прогресс', width: 140, visible: true },
    { key: 'comment', label: 'Комментарий', width: 220, visible: true },
    { key: 'partner_code', label: 'Код Партнера', width: 110, visible: true },
    { key: 'promo', label: 'Промокод', width: 120, visible: true },
    { key: 'channel', label: 'Канал', width: 100, visible: false },
    { key: 'last_message', label: 'Последнее сообщение', width: 200, visible: false },
    { key: 'telegram_id', label: 'ID Telegram', width: 120, visible: false },
    { key: 'launch_date', label: 'Дата запуска', width: 120, visible: false },
    { key: 'registration_date', label: 'Дата регистрации', width: 120, visible: false },
    { key: 'registration_type', label: 'Тип Регистрации', width: 120, visible: false },
    { key: 'pseudonym', label: 'Псевдоним', width: 120, visible: false },
    { key: 'expert_description', label: 'Описание Эксперта', width: 200, visible: false },
    { key: 'contract_link', label: 'Ссылка на договор', width: 200, visible: false },
    { key: 'training', label: 'Обучение', width: 80, visible: false },
    { key: 'card_or_account', label: 'Карта или Р/С', width: 150, visible: false },
    { key: 'partner_clients', label: 'Клиенты Партнера', width: 150, visible: false },
    { key: 'expert_clients', label: 'Клиенты Эксперта', width: 150, visible: false },
    { key: 'photo_url', label: 'Фото ссылка', width: 150, visible: false },
    { key: 'chat_id', label: 'Chat ID', width: 120, visible: false },
  ],
  LEADS: [
    { key: 'created_at', label: 'Дата заявки', width: 140, visible: true },
    { key: 'fio', label: 'ФИО', width: 200, visible: true },
    { key: 'client_telegram', label: 'ТГ Клиента', width: 180, visible: true },
    { key: 'telegram_id', label: 'ID Telegram', width: 120, visible: true },
    { key: 'sum', label: 'Сумма', width: 100, visible: true, type: 'number' },
    { key: 'status', label: 'Статус', width: 120, visible: true, type: 'status' },
    { key: 'partner_code', label: 'Код Партнера', width: 110, visible: true },
    { key: 'promo', label: 'Промокод', width: 120, visible: true },
    { key: 'discounted_price', label: 'Цена со скидкой', width: 120, visible: true },
    { key: 'product', label: 'Продукт', width: 150, visible: true },
    { key: 'company', label: 'Компания', width: 150, visible: true },
    { key: 'city', label: 'Город', width: 120, visible: false },
    { key: 'department', label: 'Подразделение', width: 120, visible: false },
    { key: 'employees', label: 'Сотрудников', width: 100, visible: false },
    { key: 'avg_salary', label: 'Средняя ЗП', width: 100, visible: false },
    { key: 'selected_expert', label: 'Выбранный эксперт', width: 150, visible: false },
    { key: 'functionality', label: 'Функционал', width: 150, visible: false },
    { key: 'service_type', label: 'Обслуживание', width: 120, visible: false },
    { key: 'messenger', label: 'Мессенджер', width: 100, visible: false },
    { key: 'partner_name', label: 'Партнер', width: 150, visible: false },
    { key: 'expert_name', label: 'Эксперт', width: 150, visible: false },
    { key: 'partner_percent', label: '% Партнера', width: 100, visible: false },
    { key: 'expert_percent', label: '% Эксперта', width: 100, visible: false },
    { key: 'partner_payout', label: 'Выплата партнеру', width: 120, visible: false },
    { key: 'expert_payout', label: 'Выплата эксперту', width: 120, visible: false },
    { key: 'chat_id', label: 'Chat ID', width: 120, visible: false },
    { key: 'client_description', label: 'Описание клиента', width: 200, visible: false },
  ],
  PARTNERS: [
    { key: 'created_at', label: 'Дата регистрации', width: 140, visible: true },
    { key: 'fio', label: 'ФИО', width: 200, visible: true },
    { key: 'email', label: 'Email', width: 180, visible: true },
    { key: 'phone', label: 'Телефон', width: 140, visible: true },
    { key: 'city', label: 'Город', width: 120, visible: true },
    { key: 'partner_code', label: 'Код Партнера', width: 110, visible: true },
    { key: 'promo', label: 'Промокод', width: 120, visible: true },
    { key: 'type', label: 'Тип Регистрации', width: 120, visible: true },
    { key: 'telegram', label: 'Телеграм', width: 150, visible: true },
    { key: 'status', label: 'Статус', width: 100, visible: true, type: 'status' },
    { key: 'pseudonym', label: 'Псевдоним', width: 120, visible: false },
    { key: 'title', label: 'Обращение', width: 100, visible: false },
    { key: 'tools', label: 'Инструменты', width: 200, visible: false },
    { key: 'spheres', label: 'Сферы', width: 200, visible: false },
    { key: 'cases', label: 'Кейсы и боты', width: 200, visible: false },
    { key: 'other', label: 'Другое', width: 200, visible: false },
    { key: 'rank', label: 'Ранг', width: 100, visible: false },
    { key: 'payout_details', label: 'Реквизиты', width: 150, visible: false },
    { key: 'photo_url', label: 'Фото ссылка', width: 150, visible: false },
    { key: 'telegram_id', label: 'ID Telegram', width: 120, visible: false },
    { key: 'chat_id', label: 'chat_id', width: 120, visible: false },
  ],
  LOGS: [
    { key: 'created_at', label: 'Timestamp', width: 150, visible: true },
    { key: 'channel_id', label: 'chat_id', width: 120, visible: true },
    { key: 'user_social_id', label: 'social_id', width: 120, visible: false },
    { key: 'user_message', label: 'Сообщение', width: 300, visible: true },
    { key: 'bot_reply', label: 'Ответ ИИ', width: 300, visible: true },
    { key: 'message_user_text', label: 'Текст юзера', width: 200, visible: false },
    { key: 'message_ai_text', label: 'Текст ИИ', width: 200, visible: false },
    { key: 'channel_name', label: 'Channel', width: 100, visible: false },
    { key: 'bot_id', label: 'bot_id', width: 120, visible: false },
    { key: 'llm', label: 'model', width: 100, visible: false },
    { key: 'tokens_user', label: 'tokens', width: 80, visible: false, type: 'number' },
    { key: 'tokens_total', label: 'user_tokens', width: 80, visible: false, type: 'number' },
    { key: 'tokens_in_source', label: 'tokens_in', width: 80, visible: false, type: 'number' },
    { key: 'tokens_out_source', label: 'tokens_out', width: 80, visible: false, type: 'number' },
    { key: 'function_error', label: 'error_log', width: 200, visible: false },
    { key: 'function_call_params', label: 'function_log', width: 200, visible: false },
    { key: 'api_key', label: 'api_key', width: 120, visible: false },
    { key: 'telegram_id', label: 'ID Telegram', width: 120, visible: false },
    { key: 'partner_code', label: 'Код Партнера', width: 110, visible: false },
    { key: 'start_code_text', label: 'Текст Код на старте', width: 150, visible: false },
    { key: 'start_time', label: 'Время старта', width: 120, visible: false },
    { key: 'status_code', label: 'Статус код', width: 100, visible: false },
    { key: 'promo', label: 'Промокод', width: 120, visible: false },
    { key: 'fio', label: 'ФИО', width: 150, visible: false },
    { key: 'status', label: 'Статус', width: 100, visible: false },
    { key: 'progress', label: 'Прогресс', width: 100, visible: false },
    { key: 'name_no_button', label: 'Имя без кнопки', width: 130, visible: false },
    { key: 'recognized_name', label: 'Распознанное имя', width: 130, visible: false },
    { key: 'recognized_id', label: 'Распознанный ID', width: 120, visible: false },
    { key: 'text_split_1', label: 'Разбитие текста 1', width: 200, visible: false },
    { key: 'text_split_2', label: 'Разбитие текста 2', width: 200, visible: false },
    { key: 'deletion', label: 'Удаление', width: 100, visible: false },
    { key: 'code_and_start', label: 'Код и старт', width: 120, visible: false },
    { key: 'error_id', label: 'ID ошибки', width: 120, visible: false },
    { key: 'double_start', label: 'Дубль старт', width: 100, visible: false },
    { key: 'double_block', label: 'Дубль блок', width: 100, visible: false },
    { key: 'last_100_messages', label: '100 последних', width: 200, visible: false },
    { key: 'last_message', label: 'Последнее сообщение', width: 200, visible: false },
    { key: 'server_name', label: 'Сервер', width: 120, visible: false },
  ],
  BROADCAST: [
    { key: 'date_sent', label: 'Дата', width: 150, visible: true },
    { key: 'message', label: 'Сообщение', width: 300, visible: true },
    { key: 'chat_ids', label: 'Получатели', width: 150, visible: true },
    { key: 'status', label: 'Статус', width: 100, visible: true, type: 'status' },
  ],
  HISTORY: [
    { key: 'created_at', label: 'Дата', width: 150, visible: true },
    { key: 'chat_id', label: 'Chat ID', width: 120, visible: true },
    { key: 'fio', label: 'ФИО', width: 150, visible: true },
    { key: 'message_text', label: 'Сообщение', width: 250, visible: true },
    { key: 'status', label: 'Статус', width: 100, visible: true, type: 'status' },
    { key: 'error_reason', label: 'Ошибка', width: 200, visible: true },
    { key: 'send_time_ms', label: 'Время (мс)', width: 80, visible: true, type: 'number' },
  ],
  REMINDERS: [
    { key: 'status_trigger', label: 'Статус-триггер', width: 150, visible: true },
    { key: 'message', label: 'Сообщение', width: 300, visible: true },
    { key: 'frequency_hours', label: 'Частота (ч)', width: 100, visible: true, type: 'number' },
    { key: 'max_sends', label: 'Макс. отправок', width: 100, visible: true, type: 'number' },
    { key: 'is_active', label: 'Активно', width: 80, visible: true },
  ],
  RULES: [
    { key: 'telegram_id', label: 'Telegram ID', width: 150, visible: true },
    { key: 'allowed_pages', label: 'Доступные страницы', width: 300, visible: true },
    { key: 'is_superuser', label: 'Суперюзер', width: 100, visible: true },
  ],
  LAWS: [
    { key: 'q', label: 'Вопрос (RU)', width: 300, visible: true },
    { key: 'q_olbanian', label: 'Вопрос (УПЧК)', width: 300, visible: true },
    { key: 'a', label: 'Ответ (RU)', width: 400, visible: true },
    { key: 'a_olbanian', label: 'Ответ (УПЧК)', width: 400, visible: true },
  ],
  SITE_TEXT: [
    { key: 'key', label: 'Ключ', width: 150, visible: true },
    { key: 'ru', label: 'RU', width: 300, visible: true },
    { key: 'olbanian', label: 'УПЧК', width: 300, visible: true },
  ],
  KNOWLEDGE: [
    { key: 'category', label: 'Категория', width: 140, visible: true },
    { key: 'title', label: 'Заголовок / Вопрос', width: 240, visible: true },
    { key: 'prompt_key', label: 'Ключ', width: 160, visible: true },
    { key: 'system_prompt', label: 'Системный промпт / Ответ', width: 340, visible: true },
    { key: 'user_prompt_template', label: 'Шаблон запроса', width: 220, visible: true },
    { key: 'bot_id', label: 'Бот / Модель', width: 110, visible: true },
    { key: 'is_active', label: 'Активен', width: 90, visible: true },
  ],
  STATUS_CONFIG: [
    { key: 'status_name', label: 'Статус', width: 150, visible: true },
    { key: 'partner_percent', label: '% Партнерам', width: 110, visible: true, type: 'number' },
    { key: 'expert_percent', label: '% Экспертам', width: 110, visible: true, type: 'number' },
    { key: 'available_actions', label: 'Доступные действия', width: 250, visible: true },
    { key: 'registration_check', label: 'Регистрация', width: 100, visible: true },
    { key: 'consultation_check', label: 'Консультация', width: 100, visible: true },
    { key: 'contract_check', label: 'Договор', width: 100, visible: true },
    { key: 'payout_by_clients', label: 'Выплата по клиентам', width: 130, visible: true },
    { key: 'client_list', label: 'Список клиентов', width: 120, visible: true },
    { key: 'sort_order', label: 'Порядок', width: 80, visible: true, type: 'number' },
  ],
};

export function ContractUrlRow({ row, onSave }: { row: any; onSave: (row: any) => void }) {
  const [editing, setEditing] = useState(false);
  const [scriptUrl, setScriptUrl] = useState(row.script_url || '');
  const [formUrl, setFormUrl] = useState(row.form_url || '');
  const handleSave = () => {
    onSave({ ...row, script_url: scriptUrl, form_url: formUrl });
    setEditing(false);
  };
  return (
    <div className="liquid-bubble-plate border border-amber-400/25 rounded-2xl p-4 sm:p-5 relative overflow-hidden backdrop-blur-md shadow-lg space-y-4">
      <span className="liquid-bubble-glare" />
      <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
        <span className="font-bold text-base bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent">
          {row.label}
        </span>
        <button
          onClick={() => (editing ? handleSave() : setEditing(true))}
          className={`px-4 py-2 text-sm font-semibold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            editing
              ? 'liquid-bubble-gold text-amber-950 font-bold border border-amber-300 shadow-md'
              : 'liquid-bubble-secondary text-zinc-200 hover:text-white border border-white/15 hover:border-amber-400/40'
          }`}
        >
          <span className="liquid-bubble-glare" />
          {editing ? (
            <>
              <Check size={15} />
              <span>Сохранить</span>
            </>
          ) : (
            <>
              <Edit2 size={15} />
              <span>Изменить</span>
            </>
          )}
        </button>
      </div>
      <div className="space-y-3 relative z-10">
        <div>
          <label className="text-sm font-medium text-zinc-300 mb-1.5 block">Ссылка скрипта (AppScript)</label>
          <input
            type="text"
            value={scriptUrl}
            onChange={(e) => setScriptUrl(e.target.value)}
            disabled={!editing}
            className="w-full bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-4 py-3 text-sm text-zinc-100 outline-none disabled:opacity-60 font-mono backdrop-blur-md transition-all"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-zinc-300 mb-1.5 block">Ссылка формы (Google Forms)</label>
          <input
            type="text"
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            disabled={!editing}
            className="w-full bg-zinc-950/40 border border-white/15 focus:border-amber-400/60 rounded-xl px-4 py-3 text-sm text-zinc-100 outline-none disabled:opacity-60 font-mono backdrop-blur-md transition-all"
          />
        </div>
      </div>
    </div>
  );
}
