import { Router, Request, Response } from 'express';
import { handleTelegramCallbackQuery } from '../../services/telegram/rich/telegramWebhookService';
import {
  getChannelSyncConfig,
  handleIncomingChannelUpdate,
  verifyWebhookSecretToken,
  writeChannelSyncLog
} from '../blog/channelBlogSyncService';

const router = Router();

router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const update = req.body || {};
    if (update.callback_query) {
      const outcome = await handleTelegramCallbackQuery(update.callback_query);
      return res.json({ ok: true, ...outcome });
    }
    return res.json({ ok: true, handled: false });
  } catch (err: any) {
    console.warn('[Telegram Webhook Note]', err?.message || err);
    return res.status(200).json({ ok: false, error: err?.message || 'Webhook error' });
  }
});

router.post('/channel-webhook', async (req: Request, res: Response) => {
  try {
    const cfg = await getChannelSyncConfig(true);
    const headerSecret = req.get('x-telegram-bot-api-secret-token');
    if (cfg.webhookSecret && !verifyWebhookSecretToken(headerSecret, cfg.webhookSecret)) {
      await writeChannelSyncLog('WARN', 'Отклонён запрос channel-webhook: неверный secret token');
      return res.status(401).json({ ok: false, error: 'Unauthorized webhook secret token' });
    }

    const update = req.body || {};
    const msg = update.channel_post || update.edited_channel_post;
    const isEdit = Boolean(update.edited_channel_post);

    if (msg?.chat && msg?.message_id) {
      const chatLabel = msg.chat.username ? `@${msg.chat.username}` : String(msg.chat.id);
      const kind = isEdit ? 'edited_channel_post' : 'channel_post';
      const albumNote = msg.media_group_id ? `, альбом ${msg.media_group_id}` : '';
      void writeChannelSyncLog(
        'INFO',
        `Получен webhook ${kind} из ${chatLabel} (пост #${msg.message_id}${albumNote})`
      );
    }

    // Respond immediately so Telegram never times out while downloading large media/videos
    res.status(200).json({ ok: true, accepted: true });

    void handleIncomingChannelUpdate(update).catch((err: any) => {
      void writeChannelSyncLog(
        'ERROR',
        `Ошибка фоновой обработки webhook поста #${msg?.message_id || '?'}: ${err?.message || err}`
      );
    });
  } catch (err: any) {
    await writeChannelSyncLog('ERROR', `Ошибка приёма channel-webhook: ${err?.message || err}`);
    if (!res.headersSent) {
      return res.status(200).json({ ok: false, error: err?.message || 'Channel webhook processing error' });
    }
  }
});

export default router;
