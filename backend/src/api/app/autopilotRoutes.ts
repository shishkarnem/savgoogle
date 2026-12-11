import { Router, Request, Response } from 'express';
import { getAll, getOne, runSql } from '../../db/database';
import { requireAdminAuth } from '../../utils/adminAuth';
import {
  getMemeAutopilotConfigAsync,
  updateMemeAutopilotConfigAsync,
  generateMemePost,
  regeneratePostImage,
  sendTestPostToAdmin,
  sendTestPostToEmail,
  schedulePostCascade,
  runMorningAutopilotGeneration,
  processPendingDeliveryQueue,
  pauseAndRescheduleNightQueue,
  normalizeQueueDatesAsync,
  rescheduleAllQueue,
  getAutopilotProgress
} from '../../services/autopilot';

const router = Router();

router.get('/meme-autopilot/config', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const config = await getMemeAutopilotConfigAsync();
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/config', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const updated = await updateMemeAutopilotConfigAsync(req.body);
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/meme-autopilot/posts', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const audience = req.query.audience as string;
    const posts =
      audience && (audience === 'clients' || audience === 'partners')
        ? await getAll('SELECT * FROM meme_posts WHERE target_audience = ? ORDER BY created_at DESC LIMIT 50', [audience])
        : await getAll('SELECT * FROM meme_posts ORDER BY created_at DESC LIMIT 50');
    res.json({ success: true, posts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/generate', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { target_audience, customTopic, customPrompt } = req.body;
    if (target_audience !== 'clients' && target_audience !== 'partners') {
      return res.status(400).json({ success: false, error: 'target_audience must be "clients" or "partners"' });
    }
    const post = await generateMemePost(target_audience, { customTopic, customPrompt });
    res.json({ success: true, post });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/regenerate-image', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { postId, customPrompt } = req.body;
    if (!postId) return res.status(400).json({ success: false, error: 'postId is required' });
    const newImageUrl = await regeneratePostImage(postId, customPrompt);
    res.json({ success: true, imageUrl: newImageUrl });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/posts', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { target_audience, title, subtitle, text_rich, image_url, image_prompt } = req.body;
    if (!target_audience || !text_rich) {
      return res.status(400).json({ success: false, error: 'target_audience and text_rich are required' });
    }
    const id = `meme_${target_audience}_${Date.now()}`;
    await runSql(
      `INSERT INTO meme_posts (
        id, target_audience, title, subtitle, text_rich, image_url, image_prompt,
        status, scheduled_for, admin_test_sent_at, recipients_total,
        recipients_sent, recipients_blocked, recipients_failed, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', null, null, 0, 0, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        id,
        target_audience,
        title || (target_audience === 'partners' ? 'Хроники партнерского спокойствия' : 'Утро доброе, бизнес непобедимый'),
        subtitle || (target_audience === 'partners' ? 'Автоматизация продаж на ваш баланс' : 'Легкость и прибыль от внедрения ИИ-продавца SAV AI'),
        text_rich,
        image_url || null,
        image_prompt || null
      ]
    );
    const created = await getOne('SELECT * FROM meme_posts WHERE id = ?', [id]);
    res.json({ success: true, post: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/meme-autopilot/posts/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, subtitle, text_rich, image_url, image_prompt, status } = req.body;
    await runSql(
      `UPDATE meme_posts SET
        title = COALESCE(?, title), subtitle = COALESCE(?, subtitle), text_rich = COALESCE(?, text_rich),
        image_url = COALESCE(?, image_url), image_prompt = COALESCE(?, image_prompt),
        status = COALESCE(?, status), updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [title, subtitle, text_rich, image_url, image_prompt, status, id]
    );
    const updated = await getOne('SELECT * FROM meme_posts WHERE id = ?', [id]);
    res.json({ success: true, post: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/meme-autopilot/posts/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    await runSql('DELETE FROM meme_posts WHERE id = ?', [req.params.id]);
    await runSql('DELETE FROM meme_delivery_queue WHERE post_id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/send-test-admin', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { postId, adminTelegramId, audience } = req.body || {};
    if (audience === 'both') {
      const [latestClient, latestPartner] = await Promise.all([
        getOne<{ id: string }>("SELECT id FROM meme_posts WHERE target_audience = 'clients' ORDER BY created_at DESC LIMIT 1"),
        getOne<{ id: string }>("SELECT id FROM meme_posts WHERE target_audience = 'partners' ORDER BY created_at DESC LIMIT 1")
      ]);
      if (!latestClient?.id && !latestPartner?.id) {
        return res.status(404).json({ success: false, error: 'Нет сохраненных постов для отправки теста' });
      }
      const clientRes = latestClient?.id ? await sendTestPostToAdmin(latestClient.id, adminTelegramId) : null;
      if (latestClient?.id && latestPartner?.id) {
        await new Promise((r) => setTimeout(r, 1500));
      }
      const partnerRes = latestPartner?.id ? await sendTestPostToAdmin(latestPartner.id, adminTelegramId) : null;
      const success = Boolean((!latestClient?.id || clientRes?.success) && (!latestPartner?.id || partnerRes?.success));
      return res.json({
        success,
        clientRes,
        partnerRes,
        error: [clientRes?.error, partnerRes?.error].filter(Boolean).join('; ') || undefined
      });
    }

    if (!postId) return res.status(400).json({ success: false, error: 'postId is required' });
    const result = await sendTestPostToAdmin(postId, adminTelegramId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/schedule-cascade', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { postId } = req.body;
    if (!postId) return res.status(400).json({ success: false, error: 'postId is required' });
    const result = await schedulePostCascade(postId);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/meme-autopilot/progress', requireAdminAuth, (_req: Request, res: Response) => {
  try {
    res.json({ success: true, progress: getAutopilotProgress() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/trigger-morning-cycle', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const result = await runMorningAutopilotGeneration();
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/meme-autopilot/queue', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    await normalizeQueueDatesAsync();

    const { status, postId, recipientType, channel } = req.query;
    let queueSql = `
      SELECT q.*, p.title as post_title, p.target_audience
      FROM meme_delivery_queue q
      LEFT JOIN meme_posts p ON q.post_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (status && status !== 'all') { queueSql += ' AND q.status = ?'; params.push(status); }
    if (postId) { queueSql += ' AND q.post_id = ?'; params.push(postId); }
    if (recipientType && recipientType !== 'all') { queueSql += ' AND q.recipient_type = ?'; params.push(recipientType); }
    if (channel && channel !== 'all') { queueSql += ' AND q.channel = ?'; params.push(channel); }
    queueSql += ' ORDER BY q.scheduled_time ASC LIMIT 300';

    let statsSql = 'SELECT status, COUNT(*) as count FROM meme_delivery_queue WHERE 1=1';
    const statsParams: any[] = [];
    if (recipientType && recipientType !== 'all') { statsSql += ' AND recipient_type = ?'; statsParams.push(recipientType); }
    if (channel && channel !== 'all') { statsSql += ' AND channel = ?'; statsParams.push(channel); }
    statsSql += ' GROUP BY status';

    const [queue, audienceCountsRows, stats] = await Promise.all([
      getAll(queueSql, params),
      getAll<{ recipient_type: string; count: number }>(
        'SELECT recipient_type, COUNT(*) as count FROM meme_delivery_queue GROUP BY recipient_type'
      ),
      getAll(statsSql, statsParams)
    ]);

    const audienceCounts: Record<string, number> = { client: 0, partner: 0, all: 0 };
    let totalAll = 0;
    for (const r of audienceCountsRows) {
      audienceCounts[r.recipient_type] = Number(r.count) || 0;
      totalAll += Number(r.count) || 0;
    }
    audienceCounts.all = totalAll;

    res.json({ success: true, queue, stats, audienceCounts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/queue/reschedule-all', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { targetDay, recipientType } = req.body;
    const result = await rescheduleAllQueue(targetDay === 'tomorrow' ? 'tomorrow' : 'today', recipientType);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/send-test-email', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { postId, email, audience } = req.body;
    const targetEmail = (email && String(email).trim()) || 'shishkarnem@gmail.com';

    if (audience === 'both') {
      const [clientRes, partnerRes] = await Promise.all([
        sendTestPostToEmail(undefined, targetEmail, 'clients'),
        sendTestPostToEmail(undefined, targetEmail, 'partners')
      ]);
      const allSuccess = clientRes.success && partnerRes.success;
      return res.json({
        success: allSuccess,
        message: allSuccess ? `Тестовые письма успешно отправлены на ${targetEmail}` : undefined,
        error: allSuccess ? undefined : [clientRes.error, partnerRes.error].filter(Boolean).join('; '),
        results: [
          { audience: 'clients', ...clientRes },
          { audience: 'partners', ...partnerRes }
        ],
        clientSuccess: clientRes.success,
        partnerSuccess: partnerRes.success,
        clientPost: clientRes.post,
        partnerPost: partnerRes.post,
        clientMessageId: clientRes.messageId,
        partnerMessageId: partnerRes.messageId,
        clientHtmlPreview: clientRes.htmlPreview,
        partnerHtmlPreview: partnerRes.htmlPreview
      });
    }

    const result = await sendTestPostToEmail(postId, targetEmail, audience);
    res.json({
      success: result.success,
      message: result.success
        ? `Тестовое письмо (${result.post?.target_audience === 'partners' ? 'Партнеры' : 'Клиенты'}) успешно отправлено на ${targetEmail}`
        : result.error || 'Не удалось отправить письмо',
      error: result.error,
      messageId: result.messageId,
      post: result.post,
      htmlPreview: result.htmlPreview
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/meme-autopilot/unsubscribe', async (req: Request, res: Response) => {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).send(
        '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Ошибка отписки — SAV AI</title></head><body style="margin:0; padding:40px 16px; background:#180b06; color:#f4ece2; font-family:sans-serif; text-align:center;"><h2>Некорректный адрес электронной почты</h2></body></html>'
      );
    }

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await Promise.all([
      runSql(
        `INSERT INTO meme_unsubscribed_emails (email, unsubscribed_at, ip, reason)
         VALUES (?, CURRENT_TIMESTAMP, ?, 'Пользователь отписался через письмо')
         ON CONFLICT (email) DO UPDATE SET unsubscribed_at = CURRENT_TIMESTAMP, ip = EXCLUDED.ip`,
        [email, String(ip)]
      ),
      runSql(
        "UPDATE meme_delivery_queue SET status = 'disabled', error_message = 'Отписан пользователем' WHERE (email = ? OR telegram_id = ?) AND status = 'pending'",
        [email, `email:${email}`]
      )
    ]);

    res.send(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Отписка от рассылки — SAV AI</title></head><body style="margin:0; padding:40px 16px; background:radial-gradient(circle at 50% 25%, #36170a 0%, #1e0d05 55%, #0f0502 100%); color:#f4ece2; font-family:-apple-system,sans-serif; text-align:center;"><div style="max-width:480px; margin:40px auto; padding:32px; background:rgba(36,16,8,0.95); border:1px solid rgba(245,197,66,0.35); border-radius:24px;"><h1 style="color:#ffffff;">Вы успешно отписались</h1><p>Адрес <strong>${email}</strong> исключен из списка напоминаний.</p><a href="/" style="display:inline-block; padding:12px 28px; border:1px solid rgba(245,197,66,0.65); border-radius:12px; color:#fff; text-decoration:none;">Вернуться на главную</a></div></body></html>`);
  } catch (err: any) {
    res.status(500).send('<h2>Ошибка отписки: ' + err.message + '</h2>');
  }
});

router.post('/meme-autopilot/process-queue', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const result = await processPendingDeliveryQueue();
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/pause-night-queue', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const result = await pauseAndRescheduleNightQueue();
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/meme-autopilot/queue/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { scheduled_time, next_send_at, status } = req.body;
    await runSql(
      'UPDATE meme_delivery_queue SET scheduled_time = COALESCE(?, scheduled_time), next_send_at = COALESCE(?, next_send_at), status = COALESCE(?, status) WHERE id = ?',
      [scheduled_time, next_send_at, status, id]
    );
    const updated = await getOne('SELECT * FROM meme_delivery_queue WHERE id = ?', [id]);
    res.json({ success: true, item: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/meme-autopilot/queue/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    await runSql('DELETE FROM meme_delivery_queue WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Элемент удален из очереди' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/queue/:id/disable', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await getOne<any>('SELECT * FROM meme_delivery_queue WHERE id = ?', [id]);
    if (!item) return res.status(404).json({ success: false, error: 'Элемент не найден' });

    await Promise.all([
      runSql("DELETE FROM meme_delivery_queue WHERE telegram_id = ? AND status = 'pending'", [item.telegram_id]),
      runSql("UPDATE meme_delivery_queue SET status = 'disabled', error_message = 'Получатель полностью отключен администратором' WHERE id = ?", [
        id
      ]),
      runSql('UPDATE leads SET autopilot_disabled = 1 WHERE telegram_id = ?', [item.telegram_id]).catch(() => {}),
      runSql('UPDATE partners SET autopilot_disabled = 1 WHERE telegram_id = ?', [item.telegram_id]).catch(() => {})
    ]);
    res.json({ success: true, message: `Получатель ${item.recipient_name || item.telegram_id} отключен от рассылок` });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/clear-pending-queue', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    await runSql("DELETE FROM meme_delivery_queue WHERE status = 'pending'");
    res.json({ success: true, message: 'Очередь ожидающих отправки очищена' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/meme-autopilot/prompts', requireAdminAuth, async (_req: Request, res: Response) => {
  try {
    const prompts = await getAll(
      `SELECT id, prompt_key, title, category, system_prompt, user_prompt_template 
       FROM ai_prompts WHERE prompt_key IN ('meme_reminder_clients', 'meme_reminder_partners') ORDER BY prompt_key ASC`
    );
    res.json({ success: true, prompts });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/meme-autopilot/prompts', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { prompt_key, system_prompt, user_prompt_template } = req.body;
    if (!prompt_key || !system_prompt) return res.status(400).json({ success: false, error: 'prompt_key and system_prompt required' });
    await Promise.all([
      runSql('UPDATE ai_prompts SET system_prompt = ?, user_prompt_template = COALESCE(?, user_prompt_template), updated_at = CURRENT_TIMESTAMP WHERE prompt_key = ?', [
        system_prompt, user_prompt_template || null, prompt_key
      ]),
      runSql('UPDATE protalk_prompts SET system_prompt = ? WHERE prompt_key = ?', [system_prompt, prompt_key])
    ]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
