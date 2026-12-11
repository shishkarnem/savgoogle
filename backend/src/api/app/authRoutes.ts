import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { getAll, getOne, runSql } from '../../db/database';
import { validateTelegramInitData } from '../telegramAuth';
import { requireAdminAuth, isAdminRequestAuthenticated } from '../../utils/adminAuth';
import { sanitizeRows } from '../../utils/securityUtils';

const router = Router();

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + '_sav_salt_2026').digest('hex');
}

router.post('/auth/telegram-sync', async (req: Request, res: Response) => {
  try {
    const { initData, telegramUser, referralCode, email, phone, location, utm } = req.body;

    let tgUser = telegramUser;
    let startParam = referralCode;
    let isHmacVerified = false;

    if (initData) {
      const validation = await validateTelegramInitData(initData);
      if (validation.isValid && validation.parsedData?.user) {
        tgUser = validation.parsedData.user;
        isHmacVerified = true;
        if (validation.parsedData.start_param && !startParam) {
          startParam = validation.parsedData.start_param;
        }
      } else if (!telegramUser) {
        return res.status(401).json({ success: false, error: validation.error || 'Invalid Telegram initData signature' });
      }
    }

    if (!tgUser || !tgUser.id) {
      return res.status(400).json({ success: false, error: 'Telegram user data is required' });
    }

    const tgIdStr = String(tgUser.id);
    let user = await getOne<any>('SELECT * FROM users WHERE telegram_id = ?', [tgIdStr]);
    let isNewUser = false;

    const firstName = tgUser.first_name || '';
    const lastName = tgUser.last_name || '';
    const username = tgUser.username || null;
    const fullName = `${firstName} ${lastName}`.trim() || username || `User ${tgIdStr}`;
    const photoUrl = tgUser.photo_url || null;
    const profileLink = username ? `https://t.me/${username}` : null;
    const isPremium = tgUser.is_premium ? 1 : 0;
    const languageCode = tgUser.language_code || 'ru';
    const allowsWriteToPm = tgUser.allows_write_to_pm ? 1 : 0;

    let referredBy: string | null = null;
    let utmSource = utm?.source || null;
    let utmMedium = utm?.medium || null;
    let utmCampaign = utm?.campaign || null;

    if (startParam) {
      const spStr = String(startParam);
      if (spStr.startsWith('ref_')) {
        referredBy = spStr.replace('ref_', '');
      } else if (/^\d+$/.test(spStr)) {
        referredBy = spStr;
      }
      if (spStr.includes('utm_')) {
        spStr.split('__').forEach(p => {
          if (p.startsWith('utm_source_')) utmSource = p.replace('utm_source_', '');
          if (p.startsWith('utm_medium_')) utmMedium = p.replace('utm_medium_', '');
          if (p.startsWith('utm_campaign_')) utmCampaign = p.replace('utm_campaign_', '');
        });
      }
    }

    const lat = location?.latitude ?? null;
    const lon = location?.longitude ?? null;

    if (user) {
      await runSql(
        `
        UPDATE users SET
          username = COALESCE(?, username),
          first_name = COALESCE(?, first_name),
          last_name = COALESCE(?, last_name),
          full_name = COALESCE(?, full_name),
          photo_url = COALESCE(?, photo_url),
          profile_link = COALESCE(?, profile_link),
          is_premium = ?,
          language_code = ?,
          allows_write_to_pm = ?,
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          latitude = COALESCE(?, latitude),
          longitude = COALESCE(?, longitude),
          last_login = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
        [
          username,
          firstName,
          lastName,
          fullName,
          photoUrl,
          profileLink,
          isPremium,
          languageCode,
          allowsWriteToPm,
          phone || null,
          email || null,
          lat,
          lon,
          user.id
        ]
      );
      user = await getOne<any>('SELECT * FROM users WHERE id = ?', [user.id]);
    } else {
      let accountLinked = false;
      if (email) {
        const emailUser = await getOne<any>('SELECT * FROM users WHERE lower(email) = ?', [email.toLowerCase().trim()]);
        if (emailUser) {
          user = emailUser;
          await runSql(
            `
            UPDATE users SET
              telegram_id = ?,
              username = COALESCE(?, username),
              first_name = COALESCE(?, first_name),
              last_name = COALESCE(?, last_name),
              photo_url = COALESCE(?, photo_url),
              profile_link = COALESCE(?, profile_link),
              is_premium = ?,
              language_code = ?,
              allows_write_to_pm = ?,
              phone = COALESCE(?, phone),
              latitude = COALESCE(?, latitude),
              longitude = COALESCE(?, longitude),
              last_login = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `,
            [
              tgIdStr,
              username,
              firstName,
              lastName,
              photoUrl,
              profileLink,
              isPremium,
              languageCode,
              allowsWriteToPm,
              phone || null,
              lat,
              lon,
              user.id
            ]
          );
          accountLinked = true;
          user = await getOne<any>('SELECT * FROM users WHERE id = ?', [user.id]);
        }
      }

      if (!accountLinked) {
        isNewUser = true;
        const id = `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const role = 'RESIDENT';
        const refCode = `ref_${tgIdStr}`;

        await runSql(
          `
          INSERT INTO users (
            id, telegram_id, email, username, first_name, last_name, full_name, photo_url,
            profile_link, is_premium, language_code, phone, allows_write_to_pm, latitude, longitude,
            role, balance, referral_reward_balance, referral_code, referred_by,
            utm_source, utm_medium, utm_campaign, status, last_login
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `,
          [
            id,
            tgIdStr,
            email ? email.toLowerCase().trim() : null,
            username,
            firstName,
            lastName,
            fullName,
            photoUrl,
            profileLink,
            isPremium,
            languageCode,
            phone || null,
            allowsWriteToPm,
            lat,
            lon,
            role,
            5000.0,
            0.0,
            refCode,
            referredBy,
            utmSource,
            utmMedium,
            utmCampaign,
            'ACTIVE'
          ]
        );

        if (referredBy) {
          try {
            await runSql(
              `UPDATE users SET referral_reward_balance = referral_reward_balance + 500.0, balance = balance + 500.0 WHERE telegram_id = ? OR referral_code = ?`,
              [String(referredBy), `ref_${referredBy}`]
            );
            await runSql(`INSERT INTO system_logs (id, level, source, message) VALUES (?, 'INFO', 'REFERRAL_REWARD', ?)`, [
              `log_${Date.now()}`,
              `[Referral] User ${fullName} (ID: ${tgIdStr}) was referred by ${referredBy}. 500 SAV reward credited.`
            ]);
          } catch (refErr) {
            console.error('Error crediting referral bonus:', refErr);
          }
        }

        await runSql(`INSERT INTO system_logs (id, level, source, message) VALUES (?, 'INFO', 'AUTH_PROTALK', ?)`, [
          `log_${Date.now()}`,
          `[BD ProTalk Auth] New user registered via Telegram (HMAC: ${isHmacVerified}): ${fullName} (@${username || tgIdStr})`
        ]);
        user = await getOne<any>('SELECT * FROM users WHERE id = ?', [id]);
      }

      const cleanEmailForPartner = email
        ? email.toLowerCase().trim()
        : user.email
          ? user.email.toLowerCase().trim()
          : null;
      const existingPartner = await getOne<any>(
        `SELECT * FROM partners WHERE (telegram_id IS NOT NULL AND telegram_id != '' AND telegram_id = ?) OR (email IS NOT NULL AND lower(email) = ?) LIMIT 1`,
        [tgIdStr, cleanEmailForPartner || '___NONE___']
      );

      if (existingPartner) {
        await runSql(`UPDATE partners SET telegram_id = ?, fio = COALESCE(fio, ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [
          tgIdStr,
          fullName,
          existingPartner.id
        ]);
      } else {
        const partnerPromo = `TG-${tgIdStr.slice(-4)}`;
        const partnerRecordId = `partners_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        await runSql(
          `INSERT INTO partners (id, fio, email, telegram, telegram_id, partner_code, promo, role, type, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'RESIDENT', 'Партнер', 'Активен', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [partnerRecordId, fullName, cleanEmailForPartner, username ? `@${username}` : null, tgIdStr, tgIdStr, partnerPromo]
        );
      }
    }

    const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await runSql(
      `INSERT INTO auth_sessions (token, user_id, telegram_id, email, auth_provider, expires_at, user_agent)
       VALUES (?, ?, ?, ?, 'telegram', ?, ?)`,
      [token, user.id, tgIdStr, user.email, expiresAt, req.headers['user-agent'] || 'WebApp']
    );

    const [safeUser] = sanitizeRows([user]);
    res.json({ success: true, token, profile: safeUser, isNewUser, isHmacVerified });
  } catch (err: any) {
    console.error('Telegram sync error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/auth/email-auth', async (req: Request, res: Response) => {
  try {
    const { email, password, telegram_id, action, first_name, last_name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email и пароль обязательны' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const passHash = hashPassword(password);
    const [existing, initialPartner] = await Promise.all([
      getAll<any>('SELECT * FROM users WHERE lower(email) = ? OR telegram_id = ?', [cleanEmail, cleanEmail]),
      getOne<any>('SELECT * FROM partners WHERE lower(email) = ? OR telegram_id = ? OR partner_code = ? LIMIT 1', [
        cleanEmail,
        cleanEmail,
        cleanEmail
      ])
    ]);

    let partnerRecord = initialPartner;
    let user: any;

    if (action === 'register') {
      if (existing && existing.length > 0) {
        return res.status(400).json({ success: false, error: 'Пользователь с таким Email уже зарегистрирован' });
      }
      if (telegram_id) {
        const tgUser = await getOne<any>('SELECT * FROM users WHERE telegram_id = ?', [String(telegram_id)]);
        if (tgUser) {
          await runSql(
            'UPDATE users SET email = ?, password_hash = ?, last_login = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [cleanEmail, passHash, tgUser.id]
          );
          user = await getOne<any>('SELECT * FROM users WHERE id = ?', [tgUser.id]);
        }
      }

      if (!user) {
        const id = `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const fn = first_name || cleanEmail.split('@')[0];
        const ln = last_name || '';
        const fullName = `${fn} ${ln}`.trim();
        const refCode = `ref_${id.replace('u_', '')}`;
        const assignedTgId = telegram_id && String(telegram_id).trim() ? String(telegram_id).trim() : null;
        const cleanPartnerCode = req.body.partner_code
          ? String(req.body.partner_code).trim()
          : partnerRecord?.partner_code || null;

        await runSql(
          `INSERT INTO users (id, email, password_hash, telegram_id, first_name, last_name, full_name, role, balance, referral_reward_balance, referral_code, status, last_login)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', CURRENT_TIMESTAMP)`,
          [id, cleanEmail, passHash, assignedTgId, fn, ln, fullName, partnerRecord?.role || 'RESIDENT', 5000.0, 0.0, refCode]
        );
        user = await getOne<any>('SELECT * FROM users WHERE id = ?', [id]);

        if (partnerRecord) {
          await runSql(
            'UPDATE partners SET email = ?, password_hash = ?, telegram_id = COALESCE(telegram_id, ?), partner_code = COALESCE(partner_code, ?) WHERE id = ?',
            [cleanEmail, passHash, assignedTgId, cleanPartnerCode, partnerRecord.id]
          );
        }
      } else if (partnerRecord) {
        await runSql('UPDATE partners SET email = ?, password_hash = ? WHERE id = ?', [cleanEmail, passHash, partnerRecord.id]);
      }
    } else {
      if (!existing || existing.length === 0) {
        if (partnerRecord && partnerRecord.password_hash === passHash) {
          const id = `u_${partnerRecord.telegram_id || Date.now()}`;
          await runSql(
            `INSERT INTO users (id, email, password_hash, telegram_id, first_name, last_name, full_name, role, balance, referral_reward_balance, status, last_login)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 5000.0, 0.0, 'ACTIVE', CURRENT_TIMESTAMP)
             ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash, last_login = CURRENT_TIMESTAMP`,
            [
              id,
              partnerRecord.email || cleanEmail,
              passHash,
              partnerRecord.telegram_id || null,
              partnerRecord.fio ? partnerRecord.fio.split(' ')[0] : 'Партнер',
              partnerRecord.fio ? partnerRecord.fio.split(' ').slice(1).join(' ') : '',
              partnerRecord.fio || 'Партнер SAV',
              partnerRecord.role || (partnerRecord.type === 'Эксперт' ? 'EXPERT' : 'RESIDENT')
            ]
          );
          user = await getOne<any>('SELECT * FROM users WHERE id = ?', [id]);
        } else {
          return res.status(404).json({ success: false, error: 'Аккаунт с таким логином или Email не найден' });
        }
      } else {
        user = existing[0];
        if (user.password_hash && user.password_hash !== passHash) {
          return res.status(401).json({ success: false, error: 'Неверный пароль' });
        }
      }

      if (telegram_id && !user.telegram_id) {
        await runSql('UPDATE users SET telegram_id = ? WHERE id = ?', [String(telegram_id), user.id]);
        user = await getOne<any>('SELECT * FROM users WHERE id = ?', [user.id]);
      }
      await runSql('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
    }

    if (!partnerRecord && user) {
      partnerRecord = await getOne<any>('SELECT * FROM partners WHERE telegram_id = ? OR lower(email) = ? LIMIT 1', [
        user.telegram_id || '',
        user.email || ''
      ]);
    }

    const token = `tok_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await runSql(
      `INSERT INTO auth_sessions (token, user_id, telegram_id, email, auth_provider, expires_at, user_agent)
       VALUES (?, ?, ?, ?, 'email', ?, ?)`,
      [token, user.id, user.telegram_id, user.email, expiresAt, req.headers['user-agent'] || 'WebApp']
    );

    const [safeUser] = sanitizeRows([user]);
    const safePartner = partnerRecord ? sanitizeRows([partnerRecord])[0] : null;
    res.json({
      success: true,
      token,
      profile: {
        ...safeUser,
        role: user.role || partnerRecord?.role || (partnerRecord?.type === 'Эксперт' ? 'EXPERT' : 'RESIDENT'),
        partner_id: partnerRecord?.id,
        partner_type: partnerRecord?.type,
        partner_fio: partnerRecord?.fio || user.full_name,
        pseudonym: partnerRecord?.pseudonym,
        partner_code: partnerRecord?.partner_code || user.telegram_id,
        photo_url: partnerRecord?.photo_url || user.avatar_url
      },
      partner: safePartner
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: 'Email обязателен для восстановления пароля' });
    }
    const cleanEmail = email.toLowerCase().trim();
    const [user, partner, mailRow] = await Promise.all([
      getOne<any>('SELECT * FROM users WHERE lower(email) = ? OR telegram_id = ?', [cleanEmail, cleanEmail]),
      getOne<any>('SELECT * FROM partners WHERE lower(email) = ? OR telegram_id = ? OR partner_code = ?', [
        cleanEmail,
        cleanEmail,
        cleanEmail
      ]),
      getOne<any>("SELECT * FROM mail_config WHERE id = 'primary_mail' LIMIT 1")
    ]);

    if (!user && !partner) {
      return res.status(404).json({ success: false, error: 'Пользователь или партнер с такой почтой/логином не найден' });
    }

    const targetEmail = user?.email || partner?.email || (cleanEmail.includes('@') ? cleanEmail : null);
    if (!targetEmail) {
      return res.status(400).json({ success: false, error: 'К данному аккаунту не привязан email для восстановления' });
    }

    const mailCfg = mailRow || {
      account_email: 'info@arenda-ropa.com',
      out_server: 'mail.hosting.reg.ru',
      smtp_ssl_port: 465,
      password: process.env.SMTP_PASSWORD || 'eV5?rW4?fEiP5*mC'
    };

    const tempPassword = 'sav_' + Math.random().toString(36).slice(2, 7) + Math.floor(100 + Math.random() * 900);
    const passHash = hashPassword(tempPassword);

    if (user) {
      await runSql('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [passHash, user.id]);
    } else if (partner) {
      const id = `u_${partner.telegram_id || Date.now()}`;
      await runSql(
        `INSERT INTO users (id, email, password_hash, telegram_id, full_name, role, status)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`,
        [id, targetEmail, passHash, partner.telegram_id || null, partner.fio || 'Партнер', partner.role || 'EXPERT']
      );
    }

    if (partner) {
      await runSql('UPDATE partners SET password_hash = ?, email = COALESCE(email, ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        passHash,
        targetEmail,
        partner.id
      ]);
    }

    let mailSent = false;
    try {
      const transporter = nodemailer.createTransport({
        host: mailCfg.out_server || 'mail.hosting.reg.ru',
        port: Number(mailCfg.smtp_ssl_port) || 465,
        secure: true,
        connectionTimeout: 8000,
        socketTimeout: 8000,
        auth: {
          user: mailCfg.account_email || 'info@arenda-ropa.com',
          pass: mailCfg.password || process.env.SMTP_PASSWORD || 'eV5?rW4?fEiP5*mC'
        },
        tls: { rejectUnauthorized: false }
      });

      const textBody = `Здравствуйте!\n\nВаш новый временный пароль: ${tempPassword}\nЛогин: ${targetEmail}\nВход: https://rent-rop.com/partner/immigration`;
      const htmlBody = `<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #0c0d10; color: #f3f4f6; padding: 28px; border-radius: 16px; border: 1px solid #f59e0b;"><h2 style="color: #fbbf24; margin-top: 0;">SAV AI • Восстановление пароля</h2><p style="font-size: 15px;">Логин: <strong>${targetEmail}</strong></p><div style="background: rgba(245,158,11,0.12); border: 1px dashed #f59e0b; border-radius: 12px; padding: 18px; text-align: center;"><code style="font-size: 24px; font-weight: bold; color: #ffffff;">${tempPassword}</code></div></div>`;

      await transporter.sendMail({
        from: `"SAV AI Партнёры" <${mailCfg.account_email || 'info@arenda-ropa.com'}>`,
        to: targetEmail,
        subject: 'SAV AI • Новый временный пароль для входа',
        text: textBody,
        html: htmlBody
      });
      mailSent = true;
    } catch (smtpErr: any) {
      console.error('[SMTP Send Error]:', smtpErr.message);
    }

    res.json({
      success: true,
      mail_sent: mailSent,
      temp_password: mailSent ? undefined : tempPassword,
      message: mailSent
        ? `Временный пароль успешно отправлен на почту ${targetEmail}`
        : `Пароль обновлен! Новый временный пароль: ${tempPassword}.`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/auth/link-email', async (req: Request, res: Response) => {
  try {
    const { userId, telegramId, email, password } = req.body;
    if (!email) return res.status(400).json({ success: false, error: 'Email обязателен для привязки' });

    const cleanEmail = email.toLowerCase().trim();
    const existingWithEmail = await getOne<any>('SELECT id FROM users WHERE lower(email) = ? AND id != ?', [
      cleanEmail,
      userId || 'none'
    ]);
    if (existingWithEmail) {
      return res.status(400).json({ success: false, error: 'Данный Email уже привязан к другому аккаунту' });
    }

    const passHash = password ? hashPassword(password) : null;
    if (userId) {
      await runSql('UPDATE users SET email = ?, password_hash = COALESCE(?, password_hash), updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        cleanEmail,
        passHash,
        userId
      ]);
    } else if (telegramId) {
      await runSql(
        'UPDATE users SET email = ?, password_hash = COALESCE(?, password_hash), updated_at = CURRENT_TIMESTAMP WHERE telegram_id = ?',
        [cleanEmail, passHash, String(telegramId)]
      );
    }

    const updated = await getOne<any>('SELECT * FROM users WHERE lower(email) = ?', [cleanEmail]);
    res.json({ success: true, profile: updated ? sanitizeRows([updated])[0] : null, message: 'Email успешно привязан к аккаунту' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/referrals/stats', async (req: Request, res: Response) => {
  try {
    const tgId = req.query.telegram_id as string;
    const userId = req.query.user_id as string;

    let targetTgId = tgId;
    if (!targetTgId && userId) {
      const u = await getOne<any>('SELECT telegram_id, referral_code FROM users WHERE id = ?', [userId]);
      targetTgId = u?.telegram_id || u?.referral_code?.replace('ref_', '');
    }
    if (!targetTgId) return res.status(400).json({ success: false, error: 'telegram_id or user_id required' });

    const tgIdStr = String(targetTgId);
    const [currentUser, invitedUsers, botSetting] = await Promise.all([
      getOne<any>('SELECT * FROM users WHERE telegram_id = ? OR id = ?', [tgIdStr, userId || '']),
      getAll<any>(
        `SELECT id, telegram_id, username, first_name, last_name, full_name, photo_url, created_at, role, status
         FROM users WHERE referred_by = ? OR referred_by = ? ORDER BY created_at DESC`,
        [tgIdStr, `ref_${tgIdStr}`]
      ),
      getOne<any>('SELECT bot_username FROM bot_settings LIMIT 1')
    ]);

    let referrerInfo = null;
    if (currentUser?.referred_by) {
      const refTg = currentUser.referred_by.replace('ref_', '');
      referrerInfo = await getOne<any>(
        'SELECT telegram_id, username, full_name, photo_url FROM users WHERE telegram_id = ? OR referral_code = ? LIMIT 1',
        [refTg, currentUser.referred_by]
      );
    }

    const botUsername = botSetting?.bot_username || 'SAVPartnerBot';
    res.json({
      success: true,
      referralLink: `https://t.me/${botUsername}?start=ref_${tgIdStr}`,
      miniAppLink: `https://t.me/${botUsername}/app?startapp=ref_${tgIdStr}`,
      rewardBalance: currentUser?.referral_reward_balance || 0.0,
      totalInvited: invitedUsers.length,
      invitedUsers,
      referrerInfo
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/auth/me', async (req: Request, res: Response) => {
  try {
    const tgId = req.query.telegram_id as string;
    const token = req.headers.authorization?.replace('Bearer ', '') || (req.query.token as string);
    let user: any = null;

    if (token) {
      const session = await getOne<any>('SELECT * FROM auth_sessions WHERE token = ?', [token]);
      if (session) user = await getOne<any>('SELECT * FROM users WHERE id = ?', [session.user_id]);
    }
    if (!user && tgId) {
      user = await getOne<any>('SELECT * FROM users WHERE telegram_id = ?', [String(tgId)]);
    }
    if (!user) {
      return res.json({ success: false, authenticated: false, profile: null });
    }

    res.json({ success: true, authenticated: true, profile: sanitizeRows([user])[0] });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/users', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const { search, role, limit } = req.query;
    let sql = 'SELECT * FROM users WHERE 1=1';
    const params: any[] = [];
    if (role && role !== 'all') {
      sql += ' AND role = ?';
      params.push(role);
    }
    if (search) {
      sql += ' AND (username LIKE ? OR full_name LIKE ? OR telegram_id LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(Math.min(Number(limit) || 100, 500));

    const users = await getAll<any>(sql, params);
    res.json({ success: true, users: sanitizeRows(users) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.patch('/users/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { role, balance, referral_reward_balance, status, full_name, phone, latitude, longitude } = req.body;
    const isAdmin = isAdminRequestAuthenticated(req);

    if (!isAdmin) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        return res.status(401).json({ success: false, error: 'Требуется авторизация' });
      }
      const session = await getOne<any>('SELECT user_id FROM auth_sessions WHERE token = ?', [token]);
      if (!session || String(session.user_id) !== String(id)) {
        return res.status(403).json({ success: false, error: 'Недостаточно прав для изменения этого профиля' });
      }
      if (role !== undefined || balance !== undefined || referral_reward_balance !== undefined || status !== undefined) {
        return res.status(403).json({ success: false, error: 'Недостаточно прав для изменения роли или баланса' });
      }
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (isAdmin && role !== undefined) { updates.push('role = ?'); params.push(role); }
    if (isAdmin && balance !== undefined) { updates.push('balance = ?'); params.push(balance); }
    if (isAdmin && referral_reward_balance !== undefined) { updates.push('referral_reward_balance = ?'); params.push(referral_reward_balance); }
    if (isAdmin && status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (full_name !== undefined) { updates.push('full_name = ?'); params.push(full_name); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone); }
    if (latitude !== undefined) { updates.push('latitude = ?'); params.push(latitude); }
    if (longitude !== undefined) { updates.push('longitude = ?'); params.push(longitude); }

    if (updates.length === 0) return res.status(400).json({ success: false, error: 'No fields to update' });
    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await runSql(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    const updatedUser = await getOne<any>('SELECT * FROM users WHERE id = ?', [id]);
    res.json({ success: true, user: updatedUser ? sanitizeRows([updatedUser])[0] : null });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/users/by-telegram/:tgId', async (req: Request, res: Response) => {
  try {
    const user = await getOne<any>('SELECT * FROM users WHERE telegram_id = ?', [String(req.params.tgId)]);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, user: sanitizeRows([user])[0] });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
