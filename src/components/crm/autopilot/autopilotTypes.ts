export interface MemePost {
  id: string;
  target_audience: 'clients' | 'partners';
  title: string;
  subtitle?: string | null;
  text_rich: string;
  image_url: string | null;
  image_prompt: string | null;
  status: 'draft' | 'approved' | 'scheduled' | 'sent' | 'cancelled';
  scheduled_for: string | null;
  admin_test_sent_at: string | null;
  recipients_total: number;
  recipients_sent: number;
  recipients_blocked: number;
  recipients_failed: number;
  created_at: string;
  updated_at: string;
}

export interface MemeAutopilotConfig {
  id: string;
  is_active: number;
  interval_days: number;
  generation_hour_msk: number;
  generation_minute_msk: number;
  send_window_start_hour_msk: number;
  send_window_end_hour_msk: number;
  admin_telegram_id: string;
  last_generation_at: string | null;
  last_dispatch_at: string | null;
  updated_at: string;
}

export interface DeliveryQueueItem {
  id: string;
  post_id: string;
  post_title?: string;
  target_audience?: string;
  recipient_type: string;
  recipient_id: string;
  recipient_name: string;
  telegram_id: string;
  bot_type: string;
  scheduled_time: string;
  sent_at: string | null;
  status: 'pending' | 'sent' | 'blocked' | 'failed' | 'disabled';
  error_message: string | null;
  next_send_at: string | null;
  channel?: 'telegram' | 'email';
  email?: string | null;
  created_at: string;
}

export interface EmailTestResult {
  success: boolean;
  message?: string;
  messageId?: string;
  clientMessageId?: string;
  partnerMessageId?: string;
  clientHtmlPreview?: string;
  partnerHtmlPreview?: string;
  clientPostTitle?: string;
  partnerPostTitle?: string;
  clientSuccess?: boolean;
  partnerSuccess?: boolean;
  targetEmail?: string;
  audience?: string;
  postTitle?: string;
  htmlPreview?: string;
  results?: unknown[];
  sentAt?: string;
}

export interface AutopilotLiveProgress {
  isActive: boolean;
  step: number;
  totalSteps: number;
  stageName: string;
  detail: string;
  percent: number;
  currentAudience: string;
  lastClientPost?: MemePost;
  lastPartnerPost?: MemePost;
  error?: string;
}

export function extractHooksForDisplay(
  post: MemePost | null,
  activeAudience: 'clients' | 'partners'
): { h1: string; h2: string; cleanText: string } {
  if (!post) {
    return {
      h1:
        activeAudience === 'partners'
          ? 'Хроники партнерского спокойствия: когда за сделку платит алгоритм'
          : 'Утро доброе, бизнес непобедимый: ИИ на боевом дежурстве',
      h2:
        activeAudience === 'partners'
          ? 'Автоматизация продаж, которая работает на ваш баланс'
          : 'Легкость и прибыль от внедрения ИИ-продавца SAV AI',
      cleanText: '',
    };
  }

  let h1 = post.title || '';
  if (!h1 || h1.includes('Мем-напоминание') || h1.includes('предпросмотр')) {
    h1 =
      post.target_audience === 'partners'
        ? 'Хроники партнерского спокойствия: когда за сделку платит алгоритм'
        : 'Утро доброе, бизнес непобедимый: ИИ на боевом дежурстве';
  }

  let h2 = post.subtitle || '';
  if (!h2 || h2.includes('Мем-напоминание') || h2.includes('предпросмотр')) {
    h2 =
      post.target_audience === 'partners'
        ? 'Автоматизация продаж, которая работает на ваш баланс'
        : 'Легкость и прибыль от внедрения ИИ-продавца SAV AI';
  }

  let clean = (post.text_rich || '').trim();
  clean = clean.replace(/^#+\s+[^\n]+\n*/gm, '');
  clean = clean.replace(/^[☕🔔✨💼🚀🎯].*напоминание.*\n*/gim, '');
  clean = clean.replace(/^.*тестовый предпросмотр.*\n*/gim, '');
  clean = clean.replace(/^.*аудитория:.*\n*/gim, '');

  if (clean.toLowerCase().startsWith(h1.toLowerCase())) {
    clean = clean.slice(h1.length).trim();
  }

  return { h1, h2, cleanText: clean };
}
