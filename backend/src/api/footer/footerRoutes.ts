import express from 'express';
import { requireAdminAuth } from '../../utils/adminAuth';
import {
  createFooterLink,
  deleteFooterLink,
  listAdminFooterData,
  listPublicFooterData,
  rebalanceFooterLinksCloud,
  reorderFooterLinks,
  saveFooterCloudSettings,
  updateFooterLink
} from './footerLinksService';

const router = express.Router();

// Public read endpoint used by GlobalFooter across the site
router.get('/footer-links', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const data = await listPublicFooterData();
    res.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[Footer Links Public Error]:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки ссылок подвала' });
  }
});

// Admin endpoints protected by server-side session authentication
router.get('/admin/footer-links', requireAdminAuth, async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const data = await listAdminFooterData();
    res.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[Footer Links Admin Error] GET:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка загрузки кнопок подвала' });
  }
});

router.post('/admin/footer-links', requireAdminAuth, async (req, res) => {
  try {
    const { label, url, description, icon_key, variant, open_in_new_tab, row_group, is_active } = req.body || {};
    const created = await createFooterLink({
      label,
      url,
      description,
      icon_key,
      variant,
      open_in_new_tab,
      row_group,
      is_active
    });
    const data = await listAdminFooterData();
    res.json({ success: true, item: created, ...data });
  } catch (err: any) {
    const msg = String(err?.message || 'Ошибка добавления кнопки');
    const status = /введите|укажите|формат|превышать|разрешены|не может/i.test(msg) ? 400 : 500;
    res.status(status).json({ success: false, error: msg });
  }
});

router.put('/admin/footer-links/settings', requireAdminAuth, async (req, res) => {
  try {
    const { distributionMode, alignment, maxRows } = req.body || {};
    const settings = await saveFooterCloudSettings({
      distributionMode,
      alignment,
      maxRows
    });
    const data = await listAdminFooterData();
    res.json({ success: true, settings, links: data.links });
  } catch (err: any) {
    console.error('[Footer Links Admin Error] PUT settings:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка сохранения настроек облака' });
  }
});

router.post('/admin/footer-links/reorder', requireAdminAuth, async (req, res) => {
  try {
    const { orderedIds } = req.body || {};
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ success: false, error: 'Ожидается массив orderedIds' });
    }
    await reorderFooterLinks(orderedIds);
    const data = await listAdminFooterData();
    res.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[Footer Links Admin Error] POST reorder:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка сортировки кнопок' });
  }
});

router.post('/admin/footer-links/rebalance', requireAdminAuth, async (req, res) => {
  try {
    const targetRows = req.body?.targetRows !== undefined ? Number(req.body.targetRows) : undefined;
    const data = await rebalanceFooterLinksCloud(targetRows);
    res.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[Footer Links Admin Error] POST rebalance:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка автоматической балансировки облака' });
  }
});

router.put('/admin/footer-links/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, error: 'Не указан идентификатор кнопки' });
    }
    const updated = await updateFooterLink(id, req.body || {});
    const data = await listAdminFooterData();
    res.json({ success: true, item: updated, ...data });
  } catch (err: any) {
    const msg = String(err?.message || 'Ошибка обновления кнопки');
    const status = /не найдена|пустым|укажите|формат|превышать|разрешены|не может/i.test(msg) ? 400 : 500;
    res.status(status).json({ success: false, error: msg });
  }
});

router.delete('/admin/footer-links/:id', requireAdminAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, error: 'Не указан идентификатор кнопки' });
    }
    await deleteFooterLink(id);
    const data = await listAdminFooterData();
    res.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[Footer Links Admin Error] DELETE:', err);
    res.status(500).json({ success: false, error: err.message || 'Ошибка удаления кнопки' });
  }
});

export default router;
