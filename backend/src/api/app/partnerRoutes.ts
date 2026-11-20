import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getAll, getOne, runSql } from '../../db/database';
import { sendTelegramMessage, getTelegramBotConfigAsync } from '../../services/telegram';
import { sendRegistrationRichTelegramNotification } from '../../services/calculator/serverPdfGenerator';
import { requireAdminAuth } from '../../utils/adminAuth';

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + '_sav_salt_2026').digest('hex');
}

function parseJsonSafe<T>(val: any, fallback: T): T {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

router.get('/cities', async (_req: Request, res: Response) => {
  try {
    const cities = await getAll('SELECT * FROM cities ORDER BY population DESC');
    res.json({ success: true, cities });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/algorithms', async (req: Request, res: Response) => {
  try {
    const { q, search, sphere, category } = req.query;
    const searchTerm = (typeof q === 'string' ? q : typeof search === 'string' ? search : '').trim();
    const sphereFilter = typeof sphere === 'string' ? sphere.trim() : '';
    const categoryFilter = typeof category === 'string' ? category.trim() : '';

    let query = 'SELECT * FROM sav_algorithms WHERE 1=1';
    const params: any[] = [];

    if (searchTerm) {
      query += ' AND (LOWER(name) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?) OR LOWER(sphere) LIKE LOWER(?))';
      params.push(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
    }
    if (sphereFilter && sphereFilter !== 'Все') {
      query += ' AND sphere = ?';
      params.push(sphereFilter);
    }
    if (categoryFilter && categoryFilter !== 'Все') {
      query += ' AND category = ?';
      params.push(categoryFilter);
    }

    query += ' ORDER BY sort_order ASC, name ASC';
    const rows = await getAll(query, params);
    const items = rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      sphere: r.sphere || 'Другое',
      category: r.category || 'Услуги',
      sortOrder: Number(r.sort_order) || 0,
      isPopular: r.is_popular === 1 || r.is_popular === true
    }));

    res.json({ success: true, items, count: items.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/marketplace/products', async (_req: Request, res: Response) => {
  try {
    const rows = await getAll('SELECT * FROM marketplace_products ORDER BY id ASC');
    const products = rows.map((r: any) => ({
      id: String(r.id),
      tildaUid: r.tilda_uid || r.id,
      sku: r.sku || '',
      brand: r.brand || 'SAV AI',
      slug: r.slug || `${r.id}-${(r.name || '').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-')}`,
      name: r.name || r.title || 'Товар SAV AI',
      category: r.category || 'SAV Решения',
      niche: r.niche || '',
      shortDescription: r.short_description || r.description || '',
      fullDescription: r.full_description || r.description || '',
      textHtml: r.text_html || '',
      modificationsText: r.modifications_text || '',
      price: Number(r.price) || 0,
      maxPrice: r.max_price ? Number(r.max_price) : r.old_price ? Number(r.old_price) : undefined,
      period: r.period || 'руб',
      imageUrl: r.image_url || r.image || '',
      demoUrl: r.demo_url || '',
      url: r.url || '',
      seoTitle: r.seo_title || '',
      seoDescr: r.seo_descr || '',
      seoKeywords: r.seo_keywords || '',
      fbTitle: r.fb_title || '',
      fbDescr: r.fb_descr || '',
      features: parseJsonSafe(r.features, []),
      integrations: parseJsonSafe(r.integrations, []),
      tabs: parseJsonSafe(r.tabs, []),
      variants: parseJsonSafe(r.variants, []),
      isPopular: r.is_popular === 1 || r.is_popular === true,
      rating: Number(r.rating) || 5.0,
      salesCount: Number(r.sales_count) || 0,
      setupTime: r.setup_time || '2 часа'
    }));

    res.json({ success: true, count: products.length, products });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/marketplace/categories', async (_req: Request, res: Response) => {
  try {
    const rows = await getAll(
      "SELECT DISTINCT category FROM marketplace_products WHERE category IS NOT NULL AND category != '' ORDER BY category ASC"
    );
    res.json({ success: true, categories: rows.map((r: any) => r.category) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/marketplace/products/batch-save', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { products, replace } = req.body;
    if (!Array.isArray(products)) return res.status(400).json({ success: false, error: 'Products array required' });
    if (replace) await runSql('DELETE FROM marketplace_products');

    let savedCount = 0;
    for (const p of products) {
      const id = String(p.id || `mp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      await runSql(
        `INSERT INTO marketplace_products (
          id, name, category, price, max_price, rating, short_description, features, image_url, is_popular
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          category = EXCLUDED.category,
          price = EXCLUDED.price,
          max_price = EXCLUDED.max_price,
          rating = EXCLUDED.rating,
          short_description = EXCLUDED.short_description,
          features = EXCLUDED.features,
          image_url = EXCLUDED.image_url,
          is_popular = EXCLUDED.is_popular,
          updated_at = CURRENT_TIMESTAMP`,
        [
          id,
          p.name || p.title || 'Новый товар',
          p.category || 'Прочее',
          Number(p.price) || 0,
          p.maxPrice || p.old_price ? Number(p.maxPrice || p.old_price) : null,
          Number(p.rating) || 5.0,
          p.shortDescription || p.description || '',
          typeof p.features === 'string' ? p.features : JSON.stringify(p.features || []),
          p.imageUrl || p.image || '',
          p.isPopular ? 1 : 0
        ]
      );
      savedCount++;
    }

    res.json({ success: true, message: `Сохранено ${savedCount} товаров`, count: savedCount });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/promo/check', async (req: Request, res: Response) => {
  try {
    const rawCode = String(req.query.code || '').trim();
    if (!rawCode) return res.json({ success: true, isValid: false, partnerName: null, discountPercent: 0 });

    const normalized = rawCode.toLowerCase();
    const [partners, users] = await Promise.all([
      getAll<any>('SELECT id, fio, pseudonym, promo, partner_code, telegram_id FROM partners'),
      getAll<any>('SELECT id, full_name, first_name, telegram_id, referral_code FROM users')
    ]);

    const match = partners.find((p: any) => {
      const pPromo = String(p.promo || '').trim().toLowerCase();
      const pCode = String(p.partner_code || '').trim().toLowerCase();
      const pTgId = String(p.telegram_id || '').trim().toLowerCase();
      return pPromo === normalized || pCode === normalized || pTgId === normalized;
    });

    if (match) {
      return res.json({
        success: true,
        isValid: true,
        discountPercent: 5,
        partnerName: match.pseudonym || match.fio || 'Партнёр',
        promoCode: match.promo || match.partner_code || rawCode,
        partnerId: match.telegram_id || match.id
      });
    }

    const userMatch = users.find((u: any) => {
      const uTgId = String(u.telegram_id || '').trim().toLowerCase();
      const uRef = String(u.referral_code || '').trim().toLowerCase();
      return uTgId === normalized || uRef === normalized;
    });

    if (userMatch) {
      return res.json({
        success: true,
        isValid: true,
        discountPercent: 5,
        partnerName: userMatch.full_name || userMatch.first_name || 'Партнёр SAV',
        promoCode: userMatch.referral_code || userMatch.telegram_id || rawCode,
        partnerId: userMatch.telegram_id || userMatch.id
      });
    }

    res.json({ success: true, isValid: false, partnerName: null, discountPercent: 0 });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/partners/resolve-ref', async (req: Request, res: Response) => {
  try {
    const rawRef = String(req.query.ref || req.query.startapp || req.query.code || '').trim();
    if (!rawRef) return res.json({ success: true, found: false });

    const normalized = rawRef.toLowerCase();
    const [partners, users] = await Promise.all([
      getAll<any>('SELECT id, fio, pseudonym, promo, partner_code, telegram_id FROM partners'),
      getAll<any>('SELECT id, full_name, first_name, referral_code, telegram_id FROM users')
    ]);

    const match = partners.find((p: any) =>
      [p.telegram_id, p.partner_code, p.promo, p.id].some(v => String(v || '').trim().toLowerCase() === normalized)
    );
    if (match) {
      return res.json({
        success: true,
        found: true,
        partner: {
          id: match.id,
          fio: match.fio,
          pseudonym: match.pseudonym,
          promo: match.promo,
          partner_code: match.partner_code,
          telegram_id: match.telegram_id
        },
        promoCode: match.promo || match.partner_code || String(match.telegram_id)
      });
    }

    const userMatch = users.find((u: any) =>
      [u.telegram_id, u.referral_code, u.id].some(v => String(v || '').trim().toLowerCase() === normalized)
    );
    if (userMatch) {
      return res.json({
        success: true,
        found: true,
        partner: {
          id: userMatch.id,
          fio: userMatch.full_name || userMatch.first_name,
          promo: userMatch.referral_code || userMatch.telegram_id,
          partner_code: userMatch.telegram_id || userMatch.id,
          telegram_id: userMatch.telegram_id
        },
        promoCode: userMatch.referral_code || userMatch.telegram_id || rawRef
      });
    }

    res.json({ success: true, found: false, promoCode: rawRef });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/update-id', async (req: Request, res: Response) => {
  try {
    const { email, id, new_telegram_id, partner_code } = req.body;
    const cleanEmail = email ? String(email).toLowerCase().trim() : null;
    const targetTgId = new_telegram_id || (id && /^\d{6,10}$/.test(String(id).trim()) ? String(id).trim() : null);
    const targetPartnerCode = partner_code ? String(partner_code).trim() : null;

    if (cleanEmail) {
      if (targetTgId) {
        await Promise.all([
          runSql('UPDATE users SET telegram_id = ? WHERE lower(email) = ?', [targetTgId, cleanEmail]),
          runSql('UPDATE partners SET telegram_id = ? WHERE lower(email) = ?', [targetTgId, cleanEmail])
        ]);
      }
      if (targetPartnerCode) {
        await runSql("UPDATE partners SET partner_code = ? WHERE lower(email) = ? AND (partner_code IS NULL OR partner_code = '')", [
          targetPartnerCode,
          cleanEmail
        ]);
      }
    }
    res.json({ success: true, telegram_id: targetTgId, partner_code: targetPartnerCode });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/partners/profile-details', async (req: Request, res: Response) => {
  try {
    const cleanTgId = req.query.tgId ? String(req.query.tgId).trim() : '';
    const cleanEmail = req.query.email ? String(req.query.email).trim().toLowerCase() : '';
    const cleanId = req.query.id ? String(req.query.id).trim() : '';

    let partner: any = null;
    let expert: any = null;
    let user: any = null;

    if (cleanTgId) {
      [partner, expert, user] = await Promise.all([
        getOne<any>('SELECT * FROM partners WHERE telegram_id = ? OR partner_code = ? LIMIT 1', [cleanTgId, cleanTgId]),
        getOne<any>('SELECT * FROM sav_experts WHERE telegram_id = ? LIMIT 1', [cleanTgId]),
        getOne<any>('SELECT id, full_name, email, telegram_id, photo_url, phone, role FROM users WHERE telegram_id = ? LIMIT 1', [
          cleanTgId
        ])
      ]);
    }
    if (!partner && cleanEmail) {
      partner = await getOne<any>('SELECT * FROM partners WHERE lower(email) = ? LIMIT 1', [cleanEmail]);
      if (!user) {
        user = await getOne<any>(
          'SELECT id, full_name, email, telegram_id, photo_url, phone, role FROM users WHERE lower(email) = ? LIMIT 1',
          [cleanEmail]
        );
      }
    }
    if (!partner && cleanId) {
      partner = await getOne<any>('SELECT * FROM partners WHERE id = ? LIMIT 1', [cleanId]);
      if (!expert) expert = await getOne<any>('SELECT * FROM sav_experts WHERE id = ? LIMIT 1', [cleanId]);
    }
    if (partner && !expert) {
      if (partner.pseudonym) {
        expert = await getOne<any>('SELECT * FROM sav_experts WHERE pseudonym = ? OR description LIKE ? LIMIT 1', [
          partner.pseudonym,
          `%${partner.pseudonym}%`
        ]);
      }
      if (!expert && partner.telegram) {
        const cleanTg = partner.telegram.replace('@', '').toLowerCase();
        expert = await getOne<any>('SELECT * FROM sav_experts WHERE lower(telegram) LIKE ? LIMIT 1', [`%${cleanTg}%`]);
      }
    }

    res.json({ success: true, partner: partner || null, expert: expert || null, user: user || null });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/update-profile', async (req: Request, res: Response) => {
  try {
    const {
      telegram_id, partner_code, email, fio, phone, telegram, promo, pseudonym,
      title, spheres, tools, cases, other, expert_description, photo_url, type, role
    } = req.body;

    const cleanTgId =
      telegram_id && String(telegram_id).trim() && /^\d{6,10}$/.test(String(telegram_id).trim())
        ? String(telegram_id).trim()
        : telegram_id && String(telegram_id).trim() && !/^\d{11,}$/.test(String(telegram_id).trim())
          ? String(telegram_id).trim()
          : null;
    const cleanPartnerCode = partner_code && String(partner_code).trim() ? String(partner_code).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPromo = promo ? String(promo).trim().toUpperCase() : null;
    const cleanTelegram = telegram ? String(telegram).trim() : null;
    const cleanFio = fio ? String(fio).trim() : null;

    if (!cleanTgId && !cleanEmail && !cleanPromo && !cleanPartnerCode) {
      return res.status(400).json({ success: false, error: 'Telegram ID, Email или Промокод обязательны для сохранения' });
    }

    const partner = await getOne<any>(
      `SELECT * FROM partners WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (partner_code IS NOT NULL AND partner_code = ?) OR (promo IS NOT NULL AND promo = ?) LIMIT 1`,
      [cleanTgId || '___NONE___', cleanEmail || '___NONE___', cleanPartnerCode || '___NONE___', cleanPromo || '___NONE___']
    );
    const targetPhotoUrl = photo_url && String(photo_url).trim().length > 0 ? String(photo_url).trim() : null;

    if (partner) {
      await runSql(
        `UPDATE partners SET
          fio = COALESCE(?, fio), email = COALESCE(?, email), telegram = COALESCE(?, telegram),
          promo = COALESCE(?, promo), pseudonym = COALESCE(?, pseudonym), title = COALESCE(?, title),
          spheres = COALESCE(?, spheres), tools = COALESCE(?, tools), cases = COALESCE(?, cases),
          other = COALESCE(?, other), expert_description = COALESCE(?, expert_description),
          photo_url = COALESCE(?, photo_url), type = COALESCE(?, type), role = COALESCE(?, role),
          telegram_id = COALESCE(?, telegram_id), partner_code = COALESCE(?, partner_code), updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          cleanFio, cleanEmail, cleanTelegram, cleanPromo, pseudonym || null, title || null,
          spheres || null, tools || null, cases || null, other || null, expert_description || null,
          targetPhotoUrl, type || null, role || null, cleanTgId, cleanPartnerCode, partner.id
        ]
      );
    } else {
      const finalPartnerCode = cleanPartnerCode || cleanTgId || Math.floor(10000000000 + Math.random() * 90000000000).toString();
      const newPartnerId = `partners_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      await runSql(
        `INSERT INTO partners (
          id, fio, email, telegram, telegram_id, partner_code, promo, pseudonym, title,
          spheres, tools, cases, other, expert_description, photo_url, type, role, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Активен', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          newPartnerId, cleanFio || 'Партнер', cleanEmail, cleanTelegram, cleanTgId, finalPartnerCode, cleanPromo,
          pseudonym || null, title || null, spheres || null, tools || null, cases || null, other || null,
          expert_description || null, targetPhotoUrl, type || (role === 'EXPERT' ? 'Эксперт' : 'Партнер'),
          role || (type === 'Эксперт' ? 'EXPERT' : 'RESIDENT')
        ]
      );
    }

    const isExpert = type === 'Эксперт' || role === 'EXPERT' || Boolean(pseudonym);
    if (isExpert) {
      const expertRecord = await getOne<any>(
        `SELECT * FROM sav_experts WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (pseudonym IS NOT NULL AND pseudonym = ?) LIMIT 1`,
        [cleanTgId || '___NONE___', pseudonym || '___NONE___']
      );
      const cleanGreeting = (title || 'Dr.').trim();
      const rawPseudo = (pseudonym || cleanFio || 'Эксперт ИИ').trim();
      const normalizedPseudo = cleanGreeting && rawPseudo.toLowerCase().startsWith(cleanGreeting.toLowerCase())
        ? rawPseudo.slice(cleanGreeting.length).trim()
        : rawPseudo;
      const expertDesc = expert_description || cases || other || spheres || 'Сертифицированный ИИ-архитектор AI-GreenLand';

      if (expertRecord) {
        await runSql(
          `UPDATE sav_experts SET
            pseudonym = COALESCE(?, pseudonym), greeting = COALESCE(?, greeting), description = COALESCE(?, description),
            spheres = COALESCE(?, spheres), tools = COALESCE(?, tools), cases = COALESCE(?, cases),
            other_info = COALESCE(?, other_info), photo_url = COALESCE(?, photo_url),
            telegram = COALESCE(?, telegram), telegram_id = COALESCE(?, telegram_id), updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`,
          [normalizedPseudo || null, cleanGreeting || null, expertDesc, spheres || null, tools || null, cases || null, other || null, targetPhotoUrl, cleanTelegram, cleanTgId, expertRecord.id]
        );
      } else {
        await runSql(
          `INSERT INTO sav_experts (id, pseudonym, greeting, description, spheres, tools, cases, other_info, photo_url, telegram, telegram_id, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [`exp_${cleanTgId || Date.now()}`, normalizedPseudo, cleanGreeting, expertDesc, spheres || null, tools || null, cases || null, other || null, targetPhotoUrl, cleanTelegram, cleanTgId]
        );
      }
    }

    if (cleanTgId || cleanEmail) {
      await runSql(
        `UPDATE users SET full_name = COALESCE(?, full_name), photo_url = COALESCE(?, photo_url), phone = COALESCE(?, phone), email = COALESCE(?, email), updated_at = CURRENT_TIMESTAMP
         WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?)`,
        [cleanFio, targetPhotoUrl, phone || null, cleanEmail, cleanTgId || '___NONE___', cleanEmail || '___NONE___']
      );
    }

    const updatedPartner = await getOne<any>(
      `SELECT * FROM partners WHERE (telegram_id IS NOT NULL AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (promo IS NOT NULL AND promo = ?) LIMIT 1`,
      [cleanTgId || '___NONE___', cleanEmail || '___NONE___', cleanPromo || '___NONE___']
    );
    const updatedExpert = isExpert
      ? await getOne<any>('SELECT * FROM sav_experts WHERE telegram_id = ? OR pseudonym = ? LIMIT 1', [
          cleanTgId || '___NONE___',
          pseudonym || '___NONE___'
        ])
      : null;

    res.json({ success: true, message: 'Данные профиля сохранены', partner: updatedPartner, expert: updatedExpert });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/upload-avatar', async (req: Request, res: Response) => {
  try {
    const { dataUrl, telegram_id, email, pseudonym } = req.body;
    if (!dataUrl) return res.status(400).json({ success: false, error: 'Изображение не предоставлено' });

    let finalPhotoUrl = dataUrl;
    const uploadToken = process.env.PROTALK_UPLOAD_TOKEN || 'b2RdUnRrWlFha1h3GHMhU2Y5GCsuGxAULisQKl0tNCo3BTJ4FSNQGCwLFxRuPRQYaGtdWGtjUgVvAH9YAmk';

    if (typeof dataUrl === 'string' && !dataUrl.startsWith('http://') && !dataUrl.startsWith('https://') && dataUrl.startsWith('data:image/')) {
      const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1].includes('svg') ? 'svg' : matches[1];
        const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
        const buffer = Buffer.from(matches[2], 'base64');
        const fileName = `avatar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;

        try {
          const { saveBufferToGallery } = await import('../../services/galleryStorageService');
          const saved = await saveBufferToGallery({
            buffer,
            filename: fileName,
            mimeType,
            folderId: 2,
            ownerId: telegram_id ? String(telegram_id).trim() : '169262990',
            description: `Аватар профиля: ${pseudonym || email || telegram_id || 'Пользователь'}`,
            preserveAlpha: true
          });
          finalPhotoUrl = saved.directCloudUrl || saved.galleryUrl || finalPhotoUrl;
        } catch (galErr) {
          console.warn('[Avatar Gallery Upload Warning]', galErr);
        }

        if (!finalPhotoUrl || finalPhotoUrl.startsWith('data:image/')) {
          return res.status(502).json({ success: false, error: 'Не удалось загрузить аватар в облачное файловое хранилище' });
        }
      }
    } else if (typeof finalPhotoUrl === 'string') {
      finalPhotoUrl = finalPhotoUrl.replace(/^https?:\/\/filestore\.pro-talk\.ru\//i, 'https://file.pro-talk.ru/tgf/');
    }

    const cleanTgId = telegram_id ? String(telegram_id).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    if (cleanTgId || cleanEmail) {
      await Promise.all([
        runSql("UPDATE partners SET photo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?)", [
          finalPhotoUrl, cleanTgId || '___NONE___', cleanEmail || '___NONE___'
        ]),
        runSql("UPDATE sav_experts SET photo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (pseudonym IS NOT NULL AND pseudonym = ?)", [
          finalPhotoUrl, cleanTgId || '___NONE___', pseudonym || '___NONE___'
        ]),
        runSql("UPDATE users SET photo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?)", [
          finalPhotoUrl, cleanTgId || '___NONE___', cleanEmail || '___NONE___'
        ])
      ]);
    }

    res.json({ success: true, photo_url: finalPhotoUrl, message: 'Аватарка успешно сохранена' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/change-password', async (req: Request, res: Response) => {
  try {
    const { email, telegramId, currentPassword, newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ success: false, error: 'Новый пароль должен содержать минимум 6 символов' });
    }
    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    const cleanTgId = telegramId ? String(telegramId).trim() : '';
    if (!cleanEmail && !cleanTgId) return res.status(400).json({ success: false, error: 'Email или Telegram ID обязателен' });

    const [user, partner] = await Promise.all([
      getOne<any>('SELECT * FROM users WHERE (email IS NOT NULL AND lower(email) = ?) OR (telegram_id IS NOT NULL AND telegram_id = ?) LIMIT 1', [
        cleanEmail || '___NONE___', cleanTgId || '___NONE___'
      ]),
      getOne<any>('SELECT * FROM partners WHERE (email IS NOT NULL AND lower(email) = ?) OR (telegram_id IS NOT NULL AND telegram_id = ?) LIMIT 1', [
        cleanEmail || '___NONE___', cleanTgId || '___NONE___'
      ])
    ]);

    if (!user && !partner) return res.status(404).json({ success: false, error: 'Пользователь не найден' });
    const existingHash = user?.password_hash || partner?.password_hash;
    if (existingHash) {
      if (!currentPassword) return res.status(400).json({ success: false, error: 'Введите текущий пароль' });
      if (hashPassword(String(currentPassword)) !== existingHash) {
        return res.status(400).json({ success: false, error: 'Неверный текущий пароль' });
      }
    }

    const newHash = hashPassword(String(newPassword));
    if (user) {
      await runSql('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newHash, user.id]);
    } else if (cleanEmail) {
      await runSql("INSERT INTO users (id, email, password_hash, telegram_id, full_name, role, status) VALUES (?, ?, ?, ?, ?, 'PARTNER', 'ACTIVE')", [
        `u_${cleanTgId || Date.now()}`, cleanEmail, newHash, cleanTgId || null, partner?.fio || 'Партнер'
      ]);
    }
    if (partner) {
      await runSql('UPDATE partners SET password_hash = ?, email = COALESCE(email, ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        newHash, cleanEmail || null, partner.id
      ]);
    }

    res.json({ success: true, message: 'Пароль успешно обновлен' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/register-notify', async (req: Request, res: Response) => {
  try {
    const result = await sendRegistrationRichTelegramNotification(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/partners/payout-request', async (req: Request, res: Response) => {
  try {
    const { telegramId, fio, telegram, phone, email, promo, rank, type, amount, availableBalance, totalPaid, method, requisites, comment } = req.body;
    if (!requisites || !String(requisites).trim()) {
      return res.status(400).json({ success: false, error: 'Реквизиты обязательны' });
    }

    const cleanTgId = telegramId ? String(telegramId).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPromo = promo ? String(promo).trim().toUpperCase() : null;

    const partner = await getOne<any>(
      'SELECT * FROM partners WHERE (telegram_id IS NOT NULL AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (promo IS NOT NULL AND promo = ?) LIMIT 1',
      [cleanTgId || '___NONE___', cleanEmail || '___NONE___', cleanPromo || '___NONE___']
    );

    const payoutId = `payout_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const numAmount = parseFloat(String(amount).replace(/\s/g, '').replace(',', '.')) || 0;
    const numBalance = parseFloat(String(availableBalance).replace(/\s/g, '').replace(',', '.')) || 0;

    await runSql(
      `INSERT INTO payout_requests (
        id, partner_id, telegram_id, fio, telegram, phone, email, promo,
        rank, type, amount, available_balance, method, requisites, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'В обработке', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        payoutId, partner?.id || null, cleanTgId || partner?.telegram_id || null,
        (fio && String(fio).trim()) || partner?.fio || 'Партнер сообщества',
        (telegram && String(telegram).trim()) || partner?.telegram || '—',
        (phone && String(phone).trim()) || partner?.phone || 'Не указан',
        cleanEmail || partner?.email || 'Не указан',
        cleanPromo || partner?.promo || '—',
        rank || partner?.rank || 'Резидент',
        type || partner?.type || 'Партнер',
        numAmount, numBalance, method || 'СБП / Карта', String(requisites).trim()
      ]
    );

    const botConfig = await getTelegramBotConfigAsync();
    const adminChatId = botConfig.adminTelegramId || '169262990';
    const richMessage = `💸 <b>Заявка на вывод средств</b>\n👤 ${fio || partner?.fio || 'Партнер'}\n💰 <b>Сумма:</b> ${numAmount.toLocaleString('ru-RU')} ₽\n💳 ${method || 'СБП / Карта'}: <code>${String(requisites).trim()}</code>\n🆔 <code>${payoutId}</code>`;

    let adminNotified = false;
    try {
      await sendTelegramMessage({ chatId: adminChatId, text: richMessage, parseMode: 'HTML' });
      adminNotified = true;
    } catch {}

    res.json({ success: true, payoutId, adminNotified, message: 'Заявка на выплату зарегистрирована' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/partners/check-promo', async (req: Request, res: Response) => {
  try {
    const rawCode = req.query.code ? String(req.query.code).trim() : '';
    const currentTgId = req.query.currentTgId ? String(req.query.currentTgId).trim() : '';
    const currentEmail = req.query.email ? String(req.query.email).trim().toLowerCase() : '';
    if (!rawCode) return res.json({ available: true, message: '' });

    const upperCode = rawCode.toUpperCase();
    const [inPartners, inUsers, inProfiles] = await Promise.all([
      getOne<any>('SELECT id, telegram_id, promo, email FROM partners WHERE UPPER(promo) = ? LIMIT 1', [upperCode]),
      getOne<any>('SELECT id, telegram_id, referral_code, email FROM users WHERE UPPER(referral_code) = ? LIMIT 1', [upperCode]),
      getOne<any>('SELECT id, telegram_id, promo FROM partner_profile WHERE UPPER(promo) = ? LIMIT 1', [upperCode])
    ]);

    const isOwn =
      (inPartners && ((currentTgId && String(inPartners.telegram_id) === currentTgId) || (currentEmail && inPartners.email?.toLowerCase() === currentEmail))) ||
      (inUsers && ((currentTgId && String(inUsers.telegram_id) === currentTgId) || (currentEmail && inUsers.email?.toLowerCase() === currentEmail))) ||
      (inProfiles && currentTgId && String(inProfiles.telegram_id) === currentTgId);

    if ((inPartners || inUsers || inProfiles) && !isOwn) {
      return res.json({ available: false, message: 'Этот промокод уже занят.' });
    }
    return res.json({ available: true, message: 'Промокод свободен' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/partners/treasury', async (req: Request, res: Response) => {
  try {
    const cleanTgId = req.query.tgId ? String(req.query.tgId).trim() : '';
    const cleanEmail = req.query.email ? String(req.query.email).trim().toLowerCase() : '';
    const cleanPromo = req.query.promo ? String(req.query.promo).trim().toUpperCase() : '';

    const partner = await getOne<any>(
      'SELECT * FROM partners WHERE (telegram_id IS NOT NULL AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?) OR (promo IS NOT NULL AND promo = ?) LIMIT 1',
      [cleanTgId || '___NONE___', cleanEmail || '___NONE___', cleanPromo || '___NONE___']
    );
    const expert = await getOne<any>(
      'SELECT * FROM sav_experts WHERE (telegram_id IS NOT NULL AND telegram_id = ?) OR (pseudonym IS NOT NULL AND pseudonym = ?) LIMIT 1',
      [cleanTgId || '___NONE___', partner?.pseudonym || '___NONE___']
    );

    const partnerPromo = partner?.promo || cleanPromo;
    const partnerId = partner?.telegram_id || cleanTgId;
    const expertPseudo = expert?.pseudonym || partner?.pseudonym || '';

    const [partnerLeadsRaw, savPartnerLeads, expertProjectsRaw, savExpertProjects] = await Promise.all([
      getAll<any>(
        `SELECT id, fio as full_name, fio as first_name, chat_id as phone, client_telegram as telegram, status, created_at, product as category, COALESCE(act_sum, discounted_price, sum, 0) as total_price, COALESCE(partner_payout, 0) as commission_amount, promo, partner_chat_id
         FROM leads WHERE partner_chat_id = ? OR partner_code = ? OR promo = ? ORDER BY created_at DESC LIMIT 100`,
        [partnerId || '___NONE___', partnerId || '___NONE___', partnerPromo || '___NONE___']
      ),
      getAll<any>(
        `SELECT id, COALESCE(full_name, (first_name || ' ' || COALESCE(last_name, ''))) as full_name, first_name, telegram_id as phone, COALESCE(telegram_client, username) as telegram, status, created_at, category, COALESCE(tariff_sum, calc_salary, service_price, 0) as total_price, project_code as partner_code
         FROM sav_leads WHERE project_code = ? OR referred_by = ? OR promo = ? ORDER BY created_at DESC LIMIT 100`,
        [partnerId || '___NONE___', partnerPromo || '___NONE___', partnerPromo || '___NONE___']
      ),
      getAll<any>(
        `SELECT id, fio as full_name, fio as first_name, chat_id as phone, client_telegram as telegram, status, created_at, product as category, functionality, COALESCE(act_sum, discounted_price, sum, 0) as total_price, COALESCE(expert_payout, 0) as expert_fee, selected_expert, expert_chat_id
         FROM leads WHERE expert_chat_id = ? OR selected_expert = ? OR selected_expert LIKE ? ORDER BY created_at DESC LIMIT 100`,
        [partnerId || '___NONE___', expertPseudo || '___NONE___', `%${expertPseudo}%`]
      ),
      getAll<any>(
        `SELECT id, COALESCE(full_name, (first_name || ' ' || COALESCE(last_name, ''))) as full_name, first_name, telegram_id as phone, COALESCE(telegram_client, username) as telegram, status, created_at, category, functionality, COALESCE(tariff_sum, calc_salary, service_price, 0) as total_price, selected_expert
         FROM sav_leads WHERE selected_expert = ? OR selected_expert LIKE ? ORDER BY created_at DESC LIMIT 100`,
        [expertPseudo || '___NONE___', `%${expertPseudo}%`]
      )
    ]);

    const allPartnerLeads = [...partnerLeadsRaw, ...savPartnerLeads];
    let partnerTotalVolume = 0, partnerCommissionEarned = 0, partnerPendingPayout = 0, partnerPaidOut = 0;
    allPartnerLeads.forEach((l: any) => {
      const price = parseFloat(l.total_price) || 85000;
      partnerTotalVolume += price;
      const commission = parseFloat(l.commission_amount) || Math.round(price * 0.25);
      partnerCommissionEarned += commission;
      if (['Оплачен', 'Завершен', 'Выплачено'].includes(l.status)) partnerPaidOut += commission;
      else partnerPendingPayout += commission;
    });

    const allExpertProjects = [...expertProjectsRaw, ...savExpertProjects];
    let expertTotalVolume = 0, expertFeesEarned = 0, expertPendingPayout = 0, expertPaidOut = 0;
    allExpertProjects.forEach((p: any) => {
      const price = parseFloat(p.total_price) || 120000;
      expertTotalVolume += price;
      const fee = parseFloat(p.expert_fee) || Math.round(price * 0.5);
      expertFeesEarned += fee;
      if (['Оплачен', 'Завершен', 'Выплачено'].includes(p.status)) expertPaidOut += fee;
      else expertPendingPayout += fee;
    });

    const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    const currentMonthIdx = new Date().getMonth();
    const monthlyData = Array.from({ length: 6 }, (_, idx) => {
      const i = 5 - idx;
      const factor = (6 - i) / 6;
      return {
        month: monthNames[(currentMonthIdx - i + 12) % 12],
        partnerCommission: Math.round(partnerCommissionEarned > 0 ? partnerCommissionEarned * (0.15 + factor * 0.15) : 18500 * factor),
        expertFee: Math.round(expertFeesEarned > 0 ? expertFeesEarned * (0.15 + factor * 0.15) : 45000 * factor),
        clientsCount: Math.max(1, Math.round(allPartnerLeads.length * factor * 0.3)),
        projectsCount: Math.max(1, Math.round(allExpertProjects.length * factor * 0.3))
      };
    });

    res.json({
      success: true,
      partnerStats: {
        referralsCount: allPartnerLeads.length,
        totalVolume: partnerTotalVolume,
        commissionRate: '25%',
        earnedCommission: partnerCommissionEarned,
        pendingPayout: partnerPendingPayout,
        paidOut: partnerPaidOut,
        leads: allPartnerLeads
      },
      expertStats: {
        projectsCount: allExpertProjects.length,
        totalVolume: expertTotalVolume,
        feeRate: '50%',
        earnedFees: expertFeesEarned,
        pendingPayout: expertPendingPayout,
        paidOut: expertPaidOut,
        projects: allExpertProjects
      },
      monthlyDynamics: monthlyData
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/app-version', async (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const row = await getOne<{ ru: string }>("SELECT ru FROM site_text WHERE key = 'app_version'");
    res.json({ success: true, version: row?.ru ? row.ru.trim() : 'v.2.38' });
  } catch {
    res.json({ success: true, version: 'v.2.38' });
  }
});

export default router;
