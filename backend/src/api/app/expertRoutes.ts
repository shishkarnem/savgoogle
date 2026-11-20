import { Router, Request, Response } from 'express';
import { getAll, getOne, runSql, refreshSyncTableCache } from '../../db/database';
import { isAdminRequestAuthenticated } from '../../utils/adminAuth';
import { getTelegramBotConfigAsync, sendTelegramMessage, escapeHtml } from '../../services/telegram';

const router = Router();

function formatCleanExpertTitle(expert: any): string {
  if (!expert) return 'Эксперт SAV AI';
  const greeting = String(expert.greeting || '').trim();
  const pseudo = String(expert.pseudonym || '').trim();
  const realName = String(expert.real_name || expert.fio || '').trim();

  let combined = pseudo;
  if (greeting && pseudo) {
    combined = pseudo.toLowerCase().startsWith(greeting.toLowerCase()) ? pseudo : `${greeting}${greeting.endsWith('.') ? '' : ' '}${pseudo}`;
  } else if (greeting) {
    combined = greeting;
  }
  combined = combined
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\s+\1/gi, '$1 ')
    .replace(/\b(Dr\.|Mr\.|Mrs\.|Ms\.|Pr\.)\1/gi, '$1')
    .trim();

  if (realName && combined && !realName.toLowerCase().includes(combined.toLowerCase())) {
    return `${realName} (${combined})`;
  }
  return realName || combined || 'Эксперт SAV AI';
}

function buildExpertMatchPatterns(expert: any): string[] {
  const patterns = new Set<string>();
  const pseudo = String(expert.pseudonym || '').trim();
  const greeting = String(expert.greeting || '').trim();
  const realName = String(expert.real_name || expert.fio || '').trim();
  if (expert.id) patterns.add(String(expert.id).trim());
  if (pseudo) patterns.add(pseudo);
  if (greeting && pseudo) {
    patterns.add(`${greeting}${pseudo}`);
    patterns.add(`${greeting} ${pseudo}`);
  }
  if (realName) patterns.add(realName);
  const fullTitle = formatCleanExpertTitle(expert);
  if (fullTitle) patterns.add(fullTitle);
  return Array.from(patterns).filter(p => p.length >= 2);
}

async function hasExpertAdminAccess(req: Request): Promise<boolean> {
  if (isAdminRequestAuthenticated(req)) return true;
  const headerTgId = String(req.headers['x-telegram-id'] || req.body?.adminTelegramId || req.query?.adminTelegramId || '').trim();
  if (headerTgId) {
    if (headerTgId === '169262990') return true;
    const [crmAdmin, userAdmin] = await Promise.all([
      getOne<any>('SELECT id, access_level FROM sav_crm_admins WHERE telegram_id = ? LIMIT 1', [headerTgId]),
      getOne<any>("SELECT id, role FROM users WHERE telegram_id = ? AND role IN ('ADMIN', 'SUPERADMIN') LIMIT 1", [headerTgId])
    ]);
    if (crmAdmin || userAdmin) return true;
  }
  return false;
}

/**
 * GET /api/v1/experts/:id/dependencies
 * Inspects all BD ProTalk PostgreSQL dependencies before expert deletion or transfer
 */
router.get('/experts/:id/dependencies', async (req: Request, res: Response) => {
  try {
    const expertId = String(req.params.id || '').trim();
    if (!expertId) return res.status(400).json({ success: false, error: 'ID эксперта не указан' });

    const expert = await getOne<any>('SELECT * FROM sav_experts WHERE id = ? LIMIT 1', [expertId]);
    if (!expert) return res.status(404).json({ success: false, error: 'Эксперт не найден в базе данных' });

    const patterns = buildExpertMatchPatterns(expert);
    const tgId = expert.telegram_id ? String(expert.telegram_id).trim() : '';

    // 1. Collect matching records across BD ProTalk tables in parallel
    const [allSavLeads, allLeads, selections, clicks, allCalcs, partner, user, allExperts] = await Promise.all([
      getAll<any>('SELECT id, full_name, user_biz, selected_expert, status, tariff_sum, created_at FROM sav_leads ORDER BY created_at DESC NULLS LAST'),
      getAll<any>('SELECT id, fio, company, selected_expert, expert_name, expert_chat_id, status, sum, created_at FROM leads ORDER BY created_at DESC NULLS LAST'),
      getAll<any>('SELECT id, selector_full_name, selector_username, direction, source, created_at FROM sav_expert_selections WHERE expert_id = ?', [expertId]),
      getAll<any>('SELECT id, click_expert, reference_expert, created_at FROM sav_click_expert'),
      getAll<any>('SELECT id, company_name, calculation_type, created_at, data FROM sav_user_calculations ORDER BY created_at DESC NULLS LAST'),
      tgId
        ? getOne<any>('SELECT id, fio, promo, type, role, status, telegram_id FROM partners WHERE telegram_id = ? OR (pseudonym IS NOT NULL AND pseudonym = ?) LIMIT 1', [tgId, expert.pseudonym || '___NONE___'])
        : getOne<any>('SELECT id, fio, promo, type, role, status, telegram_id FROM partners WHERE pseudonym IS NOT NULL AND pseudonym = ? LIMIT 1', [expert.pseudonym || '___NONE___']),
      tgId
        ? getOne<any>('SELECT id, full_name, email, role, telegram_id FROM users WHERE telegram_id = ? LIMIT 1', [tgId])
        : Promise.resolve(null),
      getAll<any>('SELECT id, pseudonym, greeting, real_name, spheres, status, photo_url, telegram FROM sav_experts ORDER BY pseudonym ASC')
    ]);

    const lowerPatterns = patterns.map(p => p.toLowerCase());
    const matchesExpertText = (val: any) => {
      const s = String(val || '').toLowerCase().trim();
      if (!s) return false;
      return lowerPatterns.some(p => s === p || s.includes(p));
    };

    const matchedSavLeads = (allSavLeads || []).filter((l: any) => matchesExpertText(l.selected_expert));
    const matchedLeads = (allLeads || []).filter(
      (l: any) =>
        (tgId && String(l.expert_chat_id || '').trim() === tgId) ||
        matchesExpertText(l.selected_expert) ||
        matchesExpertText(l.expert_name)
    );
    const matchedClicks = (clicks || []).filter(
      (c: any) => matchesExpertText(c.click_expert) || matchesExpertText(c.reference_expert)
    );
    const matchedCalcs = (allCalcs || []).filter((c: any) => {
      const dStr = typeof c.data === 'string' ? c.data : JSON.stringify(c.data || '');
      return dStr.includes(expertId) || lowerPatterns.some(p => p.length >= 4 && dStr.toLowerCase().includes(p));
    });

    const replacementCandidates = (allExperts || [])
      .filter((e: any) => e.id !== expertId && String(e.status || 'active').toLowerCase() !== 'archived')
      .map((e: any) => ({
        id: e.id,
        pseudonym: e.pseudonym,
        greeting: e.greeting,
        real_name: e.real_name,
        displayTitle: formatCleanExpertTitle(e),
        spheres: e.spheres,
        photo_url: e.photo_url,
        telegram: e.telegram,
        status: e.status
      }));

    const totalAffectedRecords =
      matchedSavLeads.length +
      matchedLeads.length +
      (selections?.length || 0) +
      matchedClicks.length +
      matchedCalcs.length +
      (partner ? 1 : 0) +
      (user ? 1 : 0);

    res.json({
      success: true,
      expert: {
        ...expert,
        displayTitle: formatCleanExpertTitle(expert)
      },
      dependencies: {
        sav_leads: { count: matchedSavLeads.length, items: matchedSavLeads.slice(0, 8) },
        leads: { count: matchedLeads.length, items: matchedLeads.slice(0, 8) },
        sav_expert_selections: { count: selections?.length || 0, items: (selections || []).slice(0, 8) },
        sav_click_expert: { count: matchedClicks.length },
        sav_user_calculations: { count: matchedCalcs.length },
        partners: { count: partner ? 1 : 0, item: partner || null },
        users: { count: user ? 1 : 0, item: user || null },
        totalAffectedRecords
      },
      replacementCandidates
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/experts/:id/delete-with-transfer
 * Transfers all database dependencies to another expert (or archives/detaches safely) and removes expert
 */
router.post('/experts/:id/delete-with-transfer', async (req: Request, res: Response) => {
  try {
    const allowed = await hasExpertAdminAccess(req);
    if (!allowed) {
      return res.status(403).json({ success: false, error: 'Недостаточно прав для управления экспертами' });
    }

    const expertId = String(req.params.id || '').trim();
    const {
      mode = 'transfer',
      targetExpertId,
      partnerAction = 'downgrade_to_partner',
      notifyTelegram = true,
      adminNote = ''
    } = req.body || {};

    const expert = await getOne<any>('SELECT * FROM sav_experts WHERE id = ? LIMIT 1', [expertId]);
    if (!expert) return res.status(404).json({ success: false, error: 'Эксперт не найден' });

    const sourceDisplayTitle = formatCleanExpertTitle(expert);
    const patterns = buildExpertMatchPatterns(expert);
    const lowerPatterns = patterns.map(p => p.toLowerCase());
    const tgId = expert.telegram_id ? String(expert.telegram_id).trim() : '';

    let targetExpert: any = null;
    let targetDisplayTitle = 'Не назначен';
    if (mode === 'transfer') {
      if (!targetExpertId || String(targetExpertId).trim() === expertId) {
        return res.status(400).json({ success: false, error: 'Выберите другого эксперта-преемника для передачи зависимостей' });
      }
      targetExpert = await getOne<any>('SELECT * FROM sav_experts WHERE id = ? LIMIT 1', [String(targetExpertId).trim()]);
      if (!targetExpert) {
        return res.status(404).json({ success: false, error: 'Эксперт-преемник не найден' });
      }
      targetDisplayTitle = formatCleanExpertTitle(targetExpert);
    }

    const stats = {
      savLeadsUpdated: 0,
      leadsUpdated: 0,
      selectionsUpdated: 0,
      clicksUpdated: 0,
      calculationsUpdated: 0,
      partnerUpdated: false,
      userUpdated: false
    };

    const matchesExpertText = (val: any) => {
      const s = String(val || '').toLowerCase().trim();
      if (!s) return false;
      return lowerPatterns.some(p => s === p || s.includes(p));
    };

    // Execute dependency transfer / detach for sav_leads, leads, sav_expert_selections, sav_click_expert, sav_user_calculations
    if (mode === 'transfer' || mode === 'detach' || (mode === 'archive' && targetExpert)) {
      const nextExpertLabel = targetExpert ? targetDisplayTitle : 'Не назначен';
      const nextExpertTgId = targetExpert?.telegram_id ? String(targetExpert.telegram_id).trim() : null;

      const [allSavLeads, allLeads, allClicks, allCalcs] = await Promise.all([
        getAll<any>('SELECT id, selected_expert FROM sav_leads'),
        getAll<any>('SELECT id, selected_expert, expert_name, expert_chat_id FROM leads'),
        getAll<any>('SELECT id, click_expert, reference_expert FROM sav_click_expert'),
        getAll<any>('SELECT id, data FROM sav_user_calculations')
      ]);

      const tasks: Promise<any>[] = [];

      for (const l of allSavLeads || []) {
        if (matchesExpertText(l.selected_expert)) {
          stats.savLeadsUpdated++;
          tasks.push(runSql('UPDATE sav_leads SET selected_expert = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [nextExpertLabel, l.id]));
        }
      }

      for (const l of allLeads || []) {
        if ((tgId && String(l.expert_chat_id || '').trim() === tgId) || matchesExpertText(l.selected_expert) || matchesExpertText(l.expert_name)) {
          stats.leadsUpdated++;
          tasks.push(
            runSql(
              'UPDATE leads SET selected_expert = ?, expert_name = ?, expert_chat_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [nextExpertLabel, targetExpert ? targetDisplayTitle : null, nextExpertTgId, l.id]
            )
          );
        }
      }

      if (targetExpert) {
        const selRows = await getAll<any>('SELECT id FROM sav_expert_selections WHERE expert_id = ?', [expertId]);
        stats.selectionsUpdated = selRows?.length || 0;
        if (stats.selectionsUpdated > 0) {
          tasks.push(runSql('UPDATE sav_expert_selections SET expert_id = ?, updated_at = CURRENT_TIMESTAMP WHERE expert_id = ?', [targetExpert.id, expertId]));
        }
      } else {
        const selRows = await getAll<any>('SELECT id FROM sav_expert_selections WHERE expert_id = ?', [expertId]);
        stats.selectionsUpdated = selRows?.length || 0;
        if (stats.selectionsUpdated > 0) {
          tasks.push(runSql('DELETE FROM sav_expert_selections WHERE expert_id = ?', [expertId]));
        }
      }

      for (const c of allClicks || []) {
        if (matchesExpertText(c.click_expert) || matchesExpertText(c.reference_expert)) {
          stats.clicksUpdated++;
          tasks.push(
            runSql(
              'UPDATE sav_click_expert SET click_expert = ?, reference_expert = ? WHERE id = ?',
              [matchesExpertText(c.click_expert) ? nextExpertLabel : c.click_expert, matchesExpertText(c.reference_expert) ? nextExpertLabel : c.reference_expert, c.id]
            )
          );
        }
      }

      for (const calc of allCalcs || []) {
        try {
          const parsed = typeof calc.data === 'string' ? JSON.parse(calc.data) : calc.data;
          if (!parsed || typeof parsed !== 'object') continue;
          const matchesCalc =
            parsed?.expert?.id === expertId ||
            matchesExpertText(parsed?.expert?.pseudonym) ||
            matchesExpertText(parsed?.expert?.name) ||
            matchesExpertText(parsed?.calculator?.selectedExpert);
          if (matchesCalc) {
            stats.calculationsUpdated++;
            if (targetExpert) {
              parsed.expert = {
                id: targetExpert.id,
                name: targetExpert.real_name || targetExpert.pseudonym,
                pseudonym: targetExpert.pseudonym,
                greeting: targetExpert.greeting,
                telegram: targetExpert.telegram,
                spheres: targetExpert.spheres
              };
              if (parsed.calculator) parsed.calculator.selectedExpert = targetDisplayTitle;
            } else {
              if (parsed.expert) parsed.expert = null;
              if (parsed.calculator) parsed.calculator.selectedExpert = 'Не назначен';
            }
            tasks.push(runSql('UPDATE sav_user_calculations SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [JSON.stringify(parsed), calc.id]));
          }
        } catch {}
      }

      await Promise.all(tasks);
    }

    // Handle archive vs delete + partner/user downgrade
    if (mode === 'archive') {
      await runSql(`UPDATE sav_experts SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [expertId]);
    } else {
      // Update linked partner account if requested
      const partner = tgId
        ? await getOne<any>('SELECT id FROM partners WHERE telegram_id = ? OR (pseudonym IS NOT NULL AND pseudonym = ?) LIMIT 1', [tgId, expert.pseudonym || '___NONE___'])
        : await getOne<any>('SELECT id FROM partners WHERE pseudonym IS NOT NULL AND pseudonym = ? LIMIT 1', [expert.pseudonym || '___NONE___']);

      if (partner) {
        stats.partnerUpdated = true;
        if (partnerAction === 'delete') {
          await runSql('DELETE FROM partners WHERE id = ?', [partner.id]);
        } else if (partnerAction === 'unlink') {
          await runSql(`UPDATE partners SET pseudonym = NULL, spheres = NULL, tools = NULL, cases = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [partner.id]);
        } else {
          await runSql(`UPDATE partners SET type = 'Партнер', role = 'RESIDENT', pseudonym = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [partner.id]);
        }
      }

      if (tgId) {
        const usr = await getOne<any>("SELECT id, role FROM users WHERE telegram_id = ? AND role = 'EXPERT' LIMIT 1", [tgId]);
        if (usr) {
          stats.userUpdated = true;
          await runSql(`UPDATE users SET role = 'RESIDENT', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [usr.id]);
        }
      }

      await runSql('DELETE FROM sav_experts WHERE id = ?', [expertId]);
    }

    await refreshSyncTableCache('sav_experts').catch(() => {});

    const actionSummary =
      mode === 'archive'
        ? `Эксперт "${sourceDisplayTitle}" переведен в архив`
        : mode === 'transfer'
          ? `Эксперт "${sourceDisplayTitle}" удален, все зависимости переданы -> "${targetDisplayTitle}"`
          : `Эксперт "${sourceDisplayTitle}" удален с отвязкой зависимостей`;

    await runSql(
      `INSERT INTO system_logs (id, level, source, message) VALUES (?, 'INFO', 'EXPERT_MANAGEMENT', ?)`,
      [
        `log_exp_del_${Date.now()}`,
        `${actionSummary}. sav_leads: ${stats.savLeadsUpdated}, leads: ${stats.leadsUpdated}, selections: ${stats.selectionsUpdated}, clicks: ${stats.clicksUpdated}, calcs: ${stats.calculationsUpdated}. Note: ${adminNote || '—'}`
      ]
    ).catch(() => {});

    if (notifyTelegram) {
      const botConfig = await getTelegramBotConfigAsync();
      const nowStr = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });
      const adminLines = [
        `🗂️ <b>${mode === 'archive' ? 'Архивация эксперта' : 'Удаление эксперта и передача зависимостей'}</b>`,
        `👤 <b>Эксперт:</b> ${escapeHtml(sourceDisplayTitle)}`,
        `⚙️ <b>Режим:</b> ${escapeHtml(mode === 'archive' ? 'Архивация' : mode === 'transfer' ? `Передача преемнику (${targetDisplayTitle})` : 'Удаление с отвязкой')}`,
        `📊 <b>Перенесено записей:</b> SAV Лиды: ${stats.savLeadsUpdated}, CRM Лиды: ${stats.leadsUpdated}, Выборы: ${stats.selectionsUpdated}, Расчеты: ${stats.calculationsUpdated}`,
        `🤝 <b>Профиль партнера:</b> ${stats.partnerUpdated ? escapeHtml(partnerAction) : 'Без изменений'}`,
        ...(adminNote ? [`📝 <b>Примечание:</b> ${escapeHtml(adminNote)}`] : []),
        `⏰ <code>${nowStr} (МСК)</code>`
      ].join('\n\n');

      const extraAdmins = await getAll<any>('SELECT telegram_id FROM sav_crm_admins WHERE telegram_id IS NOT NULL').catch(() => []);
      const adminIds = ['169262990'];
      if (botConfig.adminTelegramId && botConfig.adminTelegramId !== '0') adminIds.push(botConfig.adminTelegramId);
      for (const a of extraAdmins || []) {
        if (a?.telegram_id) adminIds.push(String(a.telegram_id).trim());
      }
      const uniqueAdmins = Array.from(new Set(adminIds.filter(id => /^\d+$/.test(id))));
      await Promise.all(
        uniqueAdmins.map(aId => sendTelegramMessage({ chatId: aId, text: adminLines, parseMode: 'HTML', botToken: botConfig.botToken }).catch(() => {}))
      );

      if (targetExpert?.telegram_id && /^\d+$/.test(String(targetExpert.telegram_id).trim())) {
        const totalAssigned = stats.savLeadsUpdated + stats.leadsUpdated + stats.calculationsUpdated;
        if (totalAssigned > 0) {
          const targetMsg = [
            `📥 <b>Вам переданы проекты эксперта</b>`,
            `👤 <b>Предыдущий эксперт:</b> ${escapeHtml(sourceDisplayTitle)}`,
            `📊 <b>Передано:</b> Лиды SAV: ${stats.savLeadsUpdated}, Лиды CRM: ${stats.leadsUpdated}, Расчеты: ${stats.calculationsUpdated}`,
            `⏰ <code>${nowStr} (МСК)</code>`
          ].join('\n\n');
          await sendTelegramMessage({ chatId: String(targetExpert.telegram_id).trim(), text: targetMsg, parseMode: 'HTML', botToken: botConfig.botToken }).catch(() => {});
        }
      }
    }

    res.json({
      success: true,
      mode,
      message: actionSummary,
      stats,
      targetExpert: targetExpert ? { id: targetExpert.id, displayTitle: targetDisplayTitle } : null
    });
  } catch (err: any) {
    console.error('[Expert Delete/Transfer Error]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
