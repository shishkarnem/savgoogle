import { Router, Request, Response } from 'express';
import { handleTelegramCallbackQuery } from '../../services/telegram/rich/telegramWebhookService';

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

export default router;
