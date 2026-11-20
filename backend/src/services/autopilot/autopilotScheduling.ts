import { getAll, getOne, runSql } from '../../db/database';
import {
  type MemePost,
  type MemeAutopilotConfig,
  getMemeAutopilotConfigAsync,
  updateMemeAutopilotConfigAsync
} from './autopilotConfig';

export function generateRandomScheduleTimes(
  count: number,
  targetDay: 'today' | 'tomorrow' | 'auto',
  startHourMsk = 10,
  endHourMsk = 17,
  maxPerMinute = 5
): Date[] {
  if (count <= 0) return [];

  const now = new Date();
  const MSK_OFFSET = 3 * 3600000;
  const nowMsk = new Date(now.getTime() + MSK_OFFSET);

  let targetYear = nowMsk.getUTCFullYear();
  let targetMonth = nowMsk.getUTCMonth();
  let targetDate = nowMsk.getUTCDate();

  const currentMskHour = nowMsk.getUTCHours();
  const currentMskMinute = nowMsk.getUTCMinutes();

  let effectiveTarget = targetDay;
  if (effectiveTarget === 'auto') {
    effectiveTarget = currentMskHour >= endHourMsk ? 'tomorrow' : 'today';
  }

  let startMinuteIndex = 0;
  if (effectiveTarget === 'tomorrow' || currentMskHour >= endHourMsk) {
    const tomorrow = new Date(Date.UTC(targetYear, targetMonth, targetDate + 1, 0, 0, 0));
    targetYear = tomorrow.getUTCFullYear();
    targetMonth = tomorrow.getUTCMonth();
    targetDate = tomorrow.getUTCDate();
    startMinuteIndex = 0;
  } else if (currentMskHour >= startHourMsk) {
    startMinuteIndex = Math.min(
      (endHourMsk - startHourMsk) * 60 - 5,
      (currentMskHour - startHourMsk) * 60 + currentMskMinute + 2
    );
  }

  const dailyTotalMinutes = Math.max(60, (endHourMsk - startHourMsk) * 60);
  const allocatedTimestamps: Date[] = [];
  const minuteUsage = new Map<number, number>();

  let dayOffset = 0;
  let curDayStartMinute = Math.max(0, startMinuteIndex);

  for (let i = 0; i < count; i++) {
    const availableMinutes: number[] = [];
    for (let m = curDayStartMinute; m < dailyTotalMinutes; m++) {
      const globalMinKey = dayOffset * 10000 + m;
      const used = minuteUsage.get(globalMinKey) || 0;
      if (used < maxPerMinute) {
        availableMinutes.push(m);
      }
    }

    if (availableMinutes.length === 0) {
      dayOffset++;
      curDayStartMinute = 0;
      i--;
      continue;
    }

    const randomMinSlot = availableMinutes[Math.floor(Math.random() * availableMinutes.length)];
    const globalMinKey = dayOffset * 10000 + randomMinSlot;
    minuteUsage.set(globalMinKey, (minuteUsage.get(globalMinKey) || 0) + 1);

    const itemDay = new Date(Date.UTC(targetYear, targetMonth, targetDate + dayOffset, 0, 0, 0));
    const itemHourMsk = startHourMsk + Math.floor(randomMinSlot / 60);
    const itemMinuteMsk = randomMinSlot % 60;
    const randomSec = Math.floor(Math.random() * 60);
    const randomMs = Math.floor(Math.random() * 1000);

    allocatedTimestamps.push(
      new Date(
        Date.UTC(
          itemDay.getUTCFullYear(),
          itemDay.getUTCMonth(),
          itemDay.getUTCDate(),
          itemHourMsk - 3,
          itemMinuteMsk,
          randomSec,
          randomMs
        )
      )
    );
  }

  for (let i = allocatedTimestamps.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allocatedTimestamps[i], allocatedTimestamps[j]] = [allocatedTimestamps[j], allocatedTimestamps[i]];
  }

  return allocatedTimestamps;
}

export function calculateCascadeWindow(config: MemeAutopilotConfig): { windowStart: Date; windowEnd: Date } {
  const times = generateRandomScheduleTimes(
    1,
    'auto',
    config.send_window_start_hour_msk,
    config.send_window_end_hour_msk,
    5
  );
  const start = times[0] || new Date();
  const end = new Date(start.getTime() + 6 * 3600000);
  return { windowStart: start, windowEnd: end };
}

export async function normalizeQueueDatesAsync(): Promise<{ normalizedCount: number }> {
  const nowIso = new Date().toISOString();

  const pastPending =
    (await getAll<{ id: string }>(
      `SELECT id FROM meme_delivery_queue 
       WHERE status = 'pending' AND (scheduled_time < ? OR (next_send_at IS NOT NULL AND next_send_at < ?))
       ORDER BY id ASC LIMIT 300`,
      [nowIso, nowIso]
    )) || [];

  if (pastPending.length > 0) {
    console.log(`[Meme Autopilot] Normalizing ${pastPending.length} pending items with past dates...`);
    const newTimes = generateRandomScheduleTimes(pastPending.length, 'auto', 10, 17, 5);
    for (let idx = 0; idx < pastPending.length; idx++) {
      const iso = newTimes[idx].toISOString();
      await runSql('UPDATE meme_delivery_queue SET scheduled_time = ?, next_send_at = ? WHERE id = ?', [
        iso,
        iso,
        pastPending[idx].id
      ]);
    }
  }

  const pastNonPending =
    (await getAll<{ id: string }>(
      `SELECT id FROM meme_delivery_queue 
       WHERE status != 'pending' AND (next_send_at IS NULL OR next_send_at < ?)
       ORDER BY id ASC LIMIT 300`,
      [nowIso]
    )) || [];

  if (pastNonPending.length > 0) {
    const nextTimes = generateRandomScheduleTimes(pastNonPending.length, 'tomorrow', 10, 17, 5);
    for (let idx = 0; idx < pastNonPending.length; idx++) {
      const iso = nextTimes[idx].toISOString();
      await runSql('UPDATE meme_delivery_queue SET next_send_at = ? WHERE id = ?', [iso, pastNonPending[idx].id]);
    }
  }

  return { normalizedCount: pastPending.length + pastNonPending.length };
}

export async function rescheduleAllQueue(
  targetDay: 'today' | 'tomorrow',
  recipientType?: string
): Promise<{ rescheduledCount: number; targetDay: string; firstScheduled?: string; lastScheduled?: string }> {
  let sql = "SELECT id FROM meme_delivery_queue WHERE status = 'pending'";
  const params: any[] = [];

  if (recipientType && recipientType !== 'all') {
    const normType = recipientType === 'clients' || recipientType === 'client' ? 'client' : 'partner';
    sql += ' AND recipient_type = ?';
    params.push(normType);
  }
  sql += ' ORDER BY id ASC LIMIT 1000';

  const items = await getAll<{ id: string }>(sql, params);
  if (!items || items.length === 0) {
    return { rescheduledCount: 0, targetDay };
  }

  const times = generateRandomScheduleTimes(items.length, targetDay, 10, 17, 5);
  for (let idx = 0; idx < items.length; idx++) {
    const iso = times[idx].toISOString();
    await runSql('UPDATE meme_delivery_queue SET scheduled_time = ?, next_send_at = ? WHERE id = ?', [
      iso,
      iso,
      items[idx].id
    ]);
  }

  console.log(`[Meme Autopilot] Rescheduled ${items.length} pending items for ${targetDay}`);
  return {
    rescheduledCount: items.length,
    targetDay,
    firstScheduled: times[0]?.toISOString(),
    lastScheduled: times[times.length - 1]?.toISOString()
  };
}

export async function schedulePostCascade(
  postId: string
): Promise<{ queuedCount: number; emailCount: number; telegramCount: number; blockedCount?: number }> {
  const post = await getOne<MemePost>('SELECT * FROM meme_posts WHERE id = ?', [postId]);
  if (!post) throw new Error('Пост не найден');

  const config = await getMemeAutopilotConfigAsync();
  const startHour = config.send_window_start_hour_msk || 10;
  const endHour = config.send_window_end_hour_msk || 17;

  let tgRecipients: Array<{ id: string; name: string; telegram_id: string; bot_type: string; is_blocked: boolean }> = [];

  if (post.target_audience === 'partners') {
    const [crmRows, partnerRows] = await Promise.all([
      getAll<any>(`
        SELECT id, fio, telegram, telegram_id, chat_id, partner_code, promo, status, status_hand, send_status, reg_check
        FROM crm
        WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id != '0')
           OR (chat_id IS NOT NULL AND chat_id != '' AND chat_id != '0')
      `),
      getAll<any>(`
        SELECT id, fio, telegram, telegram_id, chat_id, partner_code, promo, status, email
        FROM partners
        WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id != '0')
           OR (chat_id IS NOT NULL AND chat_id != '' AND chat_id != '0')
      `)
    ]);

    const partnerMap = new Map<
      string,
      { id: string; name: string; telegram_id: string; bot_type: string; is_blocked: boolean; email?: string }
    >();

    for (const r of crmRows) {
      const tgId = String(r.telegram_id || r.chat_id || '')
        .replace(/^tb|_.*$/g, '')
        .trim();
      if (!tgId) continue;

      const isBlocked =
        r.status === 'Заблокировано' ||
        r.status === 'blocked' ||
        r.status === 'BLOCKED' ||
        r.status_hand === 'Заблокировано' ||
        Boolean(
          r.send_status &&
            (r.send_status.includes('Forbidden') ||
              r.send_status.includes('blocked') ||
              r.send_status.includes('deactivated'))
        );

      partnerMap.set(tgId, {
        id: r.id,
        name: r.fio || r.telegram || `Партнер ${tgId}`,
        telegram_id: tgId,
        bot_type: 'partner_bot',
        is_blocked: isBlocked
      });
    }

    for (const p of partnerRows) {
      const tgId = String(p.telegram_id || p.chat_id || '')
        .replace(/^tb|_.*$/g, '')
        .trim();
      let matchedKey = tgId;
      if (!matchedKey || !partnerMap.has(matchedKey)) {
        for (const [k, v] of partnerMap.entries()) {
          if (p.partner_code && (p.partner_code === v.telegram_id || p.partner_code === (v as any).partner_code)) {
            matchedKey = k;
            break;
          }
        }
      }

      const isBlocked = p.status === 'Заблокировано' || p.status === 'blocked' || p.status === 'BLOCKED';
      if (matchedKey && partnerMap.has(matchedKey)) {
        const existing = partnerMap.get(matchedKey)!;
        if (p.fio && !existing.name.includes(p.fio)) existing.name = p.fio;
        if (p.email) existing.email = p.email;
        if (isBlocked) existing.is_blocked = true;
      } else if (tgId) {
        partnerMap.set(tgId, {
          id: p.id,
          name: p.fio || p.telegram || `Партнер ${tgId}`,
          telegram_id: tgId,
          bot_type: 'partner_bot',
          is_blocked: isBlocked,
          email: p.email || undefined
        });
      }
    }

    tgRecipients = Array.from(partnerMap.values());
  } else {
    const rows = await getAll<any>(`
      SELECT id, full_name, fio, telegram_client, telegram_id, status
      FROM sav_clients
      WHERE telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id != '0'
    `);
    const clientMap = new Map<string, { id: string; name: string; telegram_id: string; bot_type: string; is_blocked: boolean }>();
    for (const r of rows) {
      const tgId = String(r.telegram_id).trim();
      if (!tgId || clientMap.has(tgId)) continue;
      const isBlocked = r.status === 'Заблокировано' || r.status === 'blocked' || r.status === 'BLOCKED';
      clientMap.set(tgId, {
        id: r.id,
        name: r.full_name || r.fio || r.telegram_client || `Клиент ${tgId}`,
        telegram_id: tgId,
        bot_type: 'sales_bot',
        is_blocked: isBlocked
      });
    }
    tgRecipients = Array.from(clientMap.values());
  }

  const emailRecipients: Array<{ id: string; name: string; email: string }> = [];
  const seenEmails = new Set<string>();

  const unsubRows = (await getAll<{ email: string }>('SELECT email FROM meme_unsubscribed_emails')) || [];
  const unsubSet = new Set(unsubRows.map(u => String(u.email || '').trim().toLowerCase()));

  const addEmail = (id: string, name: string, email: string) => {
    const clean = (email || '').trim().toLowerCase();
    if (clean && clean.includes('@') && !seenEmails.has(clean) && !unsubSet.has(clean)) {
      seenEmails.add(clean);
      emailRecipients.push({ id, name, email: clean });
    }
  };

  if (post.target_audience === 'partners') {
    const [crmEmailRows, pRows, partnerUsers] = await Promise.all([
      getAll<any>("SELECT id, fio, comment FROM crm WHERE comment LIKE '%@%'"),
      getAll<any>(
        "SELECT id, fio, email FROM partners WHERE email IS NOT NULL AND email LIKE '%@%' AND (status IS NULL OR status NOT IN ('Заблокировано', 'Отказ', 'blocked', 'BLOCKED'))"
      ),
      getAll<any>(
        "SELECT id, full_name, email FROM users WHERE email IS NOT NULL AND email LIKE '%@%' AND (role = 'partner' OR role = 'PARTNER' OR referral_code IS NOT NULL) AND status = 'ACTIVE'"
      )
    ]);

    for (const r of crmEmailRows) {
      const match = r.comment?.match(/[\w.-]+@[\w.-]+\.\w+/);
      if (match) addEmail(r.id, r.fio || 'Партнер', match[0]);
    }
    for (const r of pRows) addEmail(r.id, r.fio || 'Партнер', r.email);
    for (const u of partnerUsers) addEmail(u.id, u.full_name || 'Партнер', u.email);
  } else {
    const [cRows, uRows, lRows] = await Promise.all([
      getAll<any>(
        "SELECT id, COALESCE(full_name, fio, 'Клиент SAV AI') as full_name, email FROM sav_clients WHERE email IS NOT NULL AND email LIKE '%@%'"
      ),
      getAll<any>(
        "SELECT id, COALESCE(full_name, username, 'Пользователь') as full_name, email FROM users WHERE email IS NOT NULL AND email LIKE '%@%' AND status = 'ACTIVE'"
      ),
      getAll<any>("SELECT id, fio, email FROM leads WHERE email IS NOT NULL AND email LIKE '%@%'")
    ]);
    for (const r of cRows) addEmail(r.id, r.full_name || 'Клиент', r.email);
    for (const r of uRows) addEmail(r.id, r.full_name || 'Пользователь', r.email);
    for (const r of lRows) addEmail(r.id, r.fio || 'Заявка', r.email);
  }

  const guaranteed = [
    { id: 'guar_admin', name: 'Денис (Администратор)', email: 'shishkarnem@gmail.com' },
    { id: 'guar_expert', name: 'Руслан (Эксперт SAV AI)', email: 'rentropexpert@gmail.com' },
    { id: 'guar_user', name: 'Денис (Клиент)', email: 'shishka.rnem@gmail.com' },
    { id: 'guar_partner', name: 'Игорь Сидоров (Партнер)', email: 'sid@sid.ru' }
  ];
  for (const g of guaranteed) {
    if (post.target_audience === 'partners' && g.email === 'shishka.rnem@gmail.com') continue;
    addEmail(g.id, g.name, g.email);
  }

  const activeTgRecipients = tgRecipients.filter(r => !r.is_blocked);
  const blockedTgRecipients = tgRecipients.filter(r => r.is_blocked);
  const totalRecipients = activeTgRecipients.length + emailRecipients.length;

  if (totalRecipients === 0) {
    await runSql("UPDATE meme_posts SET status = 'approved', recipients_total = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [
      postId
    ]);
    return { queuedCount: 0, emailCount: 0, telegramCount: 0, blockedCount: blockedTgRecipients.length };
  }

  const targetRecipientType = post.target_audience === 'partners' ? 'partner' : 'client';
  await runSql("DELETE FROM meme_delivery_queue WHERE recipient_type = ? AND status = 'pending'", [targetRecipientType]);

  const tgTimes = generateRandomScheduleTimes(activeTgRecipients.length, 'auto', startHour, endHour, 5);
  for (let idx = 0; idx < activeTgRecipients.length; idx++) {
    const rec = activeTgRecipients[idx];
    const scheduledIso = tgTimes[idx].toISOString();
    const queueId = `mq_${post.id}_${rec.telegram_id}_${idx}`;
    await runSql(
      `
      INSERT INTO meme_delivery_queue (
        id, post_id, recipient_type, recipient_id, recipient_name,
        telegram_id, bot_type, scheduled_time, next_send_at, status, channel, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'telegram', CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        post_id = EXCLUDED.post_id,
        scheduled_time = EXCLUDED.scheduled_time,
        next_send_at = EXCLUDED.next_send_at,
        status = 'pending'
    `,
      [queueId, post.id, targetRecipientType, rec.id, rec.name, rec.telegram_id, rec.bot_type, scheduledIso, scheduledIso]
    );
  }

  for (let idx = 0; idx < blockedTgRecipients.length; idx++) {
    const rec = blockedTgRecipients[idx];
    const queueId = `mq_blk_${post.id}_${rec.telegram_id}_${idx}`;
    const nowIso = new Date().toISOString();
    await runSql(
      `
      INSERT INTO meme_delivery_queue (
        id, post_id, recipient_type, recipient_id, recipient_name,
        telegram_id, bot_type, scheduled_time, next_send_at, status, error_message, channel, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'blocked', 'Бот заблокирован пользователем', 'telegram', CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING
    `,
      [queueId, post.id, targetRecipientType, rec.id, rec.name, rec.telegram_id, rec.bot_type, nowIso, nowIso]
    );
  }

  const emailTimes = generateRandomScheduleTimes(emailRecipients.length, 'auto', startHour, endHour, 3);
  for (let idx = 0; idx < emailRecipients.length; idx++) {
    const rec = emailRecipients[idx];
    const scheduledIso = emailTimes[idx].toISOString();
    const queueId = `mq_email_${post.id}_${rec.email.replace(/[^a-zA-Z0-9]/g, '_')}_${idx}`;
    await runSql(
      `
      INSERT INTO meme_delivery_queue (
        id, post_id, recipient_type, recipient_id, recipient_name,
        telegram_id, bot_type, scheduled_time, next_send_at, status, channel, email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'smtp_email', ?, ?, 'pending', 'email', ?, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        scheduled_time = EXCLUDED.scheduled_time,
        next_send_at = EXCLUDED.next_send_at,
        status = 'pending'
    `,
      [queueId, post.id, targetRecipientType, rec.id, rec.name, `email:${rec.email}`, scheduledIso, scheduledIso, rec.email]
    );
  }

  const firstDate = tgTimes[0] || emailTimes[0] || new Date();
  await runSql(
    `UPDATE meme_posts SET status = 'scheduled', scheduled_for = ?, recipients_total = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [firstDate.toISOString(), totalRecipients, postId]
  );

  console.log(
    `[Meme Autopilot] Scheduled cascade for ${postId}: ${activeTgRecipients.length} active TG, ${blockedTgRecipients.length} blocked, ${emailRecipients.length} Email`
  );
  return {
    queuedCount: totalRecipients,
    emailCount: emailRecipients.length,
    telegramCount: activeTgRecipients.length,
    blockedCount: blockedTgRecipients.length
  };
}

export async function pauseAndRescheduleNightQueue(): Promise<{ rescheduledCount: number }> {
  await updateMemeAutopilotConfigAsync({ is_active: 0 });
  const result = await rescheduleAllQueue('tomorrow', 'all');
  console.log(`[Meme Autopilot] Autopilot paused. Rescheduled ${result.rescheduledCount} items to tomorrow.`);
  return { rescheduledCount: result.rescheduledCount };
}
