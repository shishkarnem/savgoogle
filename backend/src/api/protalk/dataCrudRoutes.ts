import { Router, Request, Response } from 'express';
import { getAll, runSql, PROTALK_CORE_TABLES } from '../../db/database';
import { RESTRICTED_SYSTEM_TABLES, sanitizeRows } from '../../utils/securityUtils';

const router = Router();
const ALLOWED_DATA_TABLES = new Set(PROTALK_CORE_TABLES.map(t => t.toLowerCase()));

function resolveAllowedTable(rawTable: string): string | null {
  const sanitized = String(rawTable || '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (ALLOWED_DATA_TABLES.has(sanitized)) return sanitized;
  const snake = String(rawTable || '').replace(/-/g, '_').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (ALLOWED_DATA_TABLES.has(snake)) return snake;
  return null;
}

export async function getUnifiedPartnersFromDb(): Promise<any[]> {
  const [crmRows, partnerRows] = await Promise.all([getAll('SELECT * FROM crm'), getAll('SELECT * FROM partners')]);
  const partnerMap = new Map<string, any>();

  for (const c of crmRows || []) {
    const tgId = String(c.telegram_id || c.chat_id || '')
      .replace(/^tb|_.*$/g, '')
      .trim();
    const key = tgId || c.id;
    const emailMatch = c.email || (c.comment && String(c.comment).match(/[\w.-]+@[\w.-]+\.\w+/)?.[0]) || '';
    const isBlocked =
      c.status === 'Заблокировано' ||
      c.status === 'blocked' ||
      c.status === 'BLOCKED' ||
      c.status_hand === 'Заблокировано' ||
      Boolean(
        c.send_status &&
          (c.send_status.includes('Forbidden') || c.send_status.includes('blocked') || c.send_status.includes('deactivated'))
      );

    partnerMap.set(key, {
      ...c,
      id: c.id,
      telegram_id: tgId || c.telegram_id || c.chat_id,
      chat_id: tgId || c.chat_id || c.telegram_id,
      type: c.registration_type || (c.reg_check === '✅' ? 'Зарегистрирован' : 'В ожидании регистрации'),
      email: emailMatch,
      status: isBlocked ? 'Заблокировано' : c.status || (c.reg_check === '✅' ? 'Активен' : 'В ожидании')
    });
  }

  for (const p of partnerRows || []) {
    const tgId = String(p.telegram_id || p.chat_id || '')
      .replace(/^tb|_.*$/g, '')
      .trim();
    let existing: any = tgId && partnerMap.has(tgId) ? partnerMap.get(tgId) : null;
    if (!existing) {
      for (const [, v] of partnerMap.entries()) {
        if (
          (p.partner_code && v.partner_code === p.partner_code) ||
          (p.promo && v.promo === p.promo) ||
          (p.email && v.email && p.email.toLowerCase() === v.email.toLowerCase())
        ) {
          existing = v;
          break;
        }
      }
    }

    if (existing) {
      Object.assign(existing, {
        fio: p.fio || existing.fio,
        email: p.email || existing.email,
        phone: p.phone || existing.phone,
        city: p.city || existing.city,
        payout_details: p.payout_details || existing.payout_details,
        promo: p.promo || existing.promo,
        partner_code: p.partner_code || existing.partner_code,
        rank: p.rank || existing.rank,
        type: 'Зарегистрирован',
        status: existing.status === 'Заблокировано' ? 'Заблокировано' : p.status || existing.status || 'Активен'
      });
    } else {
      partnerMap.set(tgId || p.id, {
        ...p,
        id: p.id,
        telegram_id: tgId || p.telegram_id,
        chat_id: tgId || p.chat_id || p.telegram_id,
        type: 'Зарегистрирован',
        status: p.status || 'Активен'
      });
    }
  }

  return Array.from(partnerMap.values());
}

router.get('/:table', async (req: Request, res: Response) => {
  try {
    const safeTable = resolveAllowedTable(req.params.table);
    if (!safeTable) {
      return res.status(404).json({
        success: false,
        error: `Таблица "${String(req.params.table).replace(/[^a-zA-Z0-9_-]/g, '')}" не найдена в схеме BD ProTalk.`,
        data: []
      });
    }

    if (RESTRICTED_SYSTEM_TABLES.has(safeTable)) {
      return res.status(403).json({
        success: false,
        error: 'Доступ к таблице системной конфигурации ограничен в целях безопасности.',
        data: []
      });
    }

    const queryParams = { ...req.query };
    const limit = queryParams._limit
      ? parseInt(String(queryParams._limit), 10)
      : queryParams.limit
        ? parseInt(String(queryParams.limit), 10)
        : 500;
    const offset = queryParams._offset
      ? parseInt(String(queryParams._offset), 10)
      : queryParams.offset
        ? parseInt(String(queryParams.offset), 10)
        : 0;
    const orderBy = queryParams._order_by || queryParams.order_by || queryParams._sort || 'created_at';
    const orderDir = String(queryParams._order_dir || queryParams.order_dir || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    ['_limit', 'limit', '_offset', 'offset', '_order_by', 'order_by', '_order_dir', 'order_dir', '_sort', '_select', 'select'].forEach(
      k => delete queryParams[k]
    );
    const orParam = queryParams._or || queryParams.or;
    delete queryParams._or;
    delete queryParams.or;

    const whereClauses: string[] = [];
    const params: any[] = [];

    if (orParam && typeof orParam === 'string') {
      const orClauses: string[] = [];
      for (const part of orParam.split(',').map(s => s.trim()).filter(Boolean)) {
        const dotIdx1 = part.indexOf('.');
        if (dotIdx1 > 0) {
          const col = part.slice(0, dotIdx1).replace(/[^a-zA-Z0-9_]/g, '');
          const rest = part.slice(dotIdx1 + 1);
          const dotIdx2 = rest.indexOf('.');
          const op = dotIdx2 > 0 ? rest.slice(0, dotIdx2) : 'eq';
          const val = dotIdx2 > 0 ? rest.slice(dotIdx2 + 1) : rest;
          if (col) {
            if (op === 'neq' || op === 'ne') { orClauses.push(`${col} != ?`); params.push(val); }
            else if (op === 'like' || op === 'ilike') { orClauses.push(`${col} LIKE ?`); params.push(val); }
            else if (op === 'is' && (val === 'null' || val === 'not.null')) {
              orClauses.push(val === 'null' ? `${col} IS NULL` : `${col} IS NOT NULL`);
            } else { orClauses.push(`${col} = ?`); params.push(val); }
          }
        }
      }
      if (orClauses.length > 0) whereClauses.push(`(${orClauses.join(' OR ')})`);
    }

    for (const [key, value] of Object.entries(queryParams)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeKey) continue;
      const strVal = String(value);
      if (strVal === 'null' || strVal === 'is.null') whereClauses.push(`${safeKey} IS NULL`);
      else if (strVal === 'not.null' || strVal === 'not.is.null') whereClauses.push(`${safeKey} IS NOT NULL`);
      else if (strVal.startsWith('eq.')) { whereClauses.push(`${safeKey} = ?`); params.push(strVal.slice(3)); }
      else if (strVal.startsWith('neq.') || strVal.startsWith('ne.')) { whereClauses.push(`${safeKey} != ?`); params.push(strVal.replace(/^(neq|ne)\./, '')); }
      else if (strVal.startsWith('like.') || strVal.startsWith('ilike.')) { whereClauses.push(`${safeKey} LIKE ?`); params.push(strVal.replace(/^(like|ilike)\./, '')); }
      else if (strVal.startsWith('in.')) {
        const inVals = strVal.slice(3).replace(/^\(|\)$/g, '').split(',');
        whereClauses.push(`${safeKey} IN (${inVals.map(() => '?').join(',')})`);
        params.push(...inVals);
      } else { whereClauses.push(`${safeKey} = ?`); params.push(strVal); }
    }

    if (safeTable === 'partners' && whereClauses.length === 0) {
      const unified = await getUnifiedPartnersFromDb();
      return res.json({ success: true, data: sanitizeRows(unified.slice(offset, offset + Math.min(limit, 2000))) });
    }

    let sql = `SELECT * FROM ${safeTable}`;
    if (whereClauses.length > 0) sql += ` WHERE ${whereClauses.join(' AND ')}`;
    sql += ` ORDER BY ${String(orderBy).replace(/[^a-zA-Z0-9_]/g, '')} ${orderDir} LIMIT ${Math.min(limit, 2000)} OFFSET ${offset}`;

    let rows = (await getAll(sql, params)) || [];
    if (safeTable === 'crm') {
      rows = rows.map((r: any) => ({
        ...r,
        chat_id: r.chat_id || r.telegram_id || r.id,
        telegram_id: r.telegram_id || r.chat_id || r.id,
        email: r.email || (r.comment && String(r.comment).match(/[\w.-]+@[\w.-]+\.\w+/)?.[0]) || ''
      }));
    }

    res.json({ success: true, data: sanitizeRows(rows) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, data: [] });
  }
});

router.post('/:table', async (req: Request, res: Response) => {
  try {
    const safeTable = resolveAllowedTable(req.params.table);
    if (!safeTable) return res.status(404).json({ success: false, error: 'Таблица не найдена.' });
    if (RESTRICTED_SYSTEM_TABLES.has(safeTable)) {
      return res.status(403).json({ success: false, error: 'Модификация системных таблиц ограничена.' });
    }

    const body = req.body;
    if (!body || typeof body !== 'object') return res.status(400).json({ success: false, error: 'Invalid request body' });

    const items = Array.isArray(body) ? body : [body];
    const insertedRows: any[] = [];

    for (const item of items) {
      const data = { ...item };
      if (!data.id && (data.id === undefined || data.id === null)) {
        data.id = `${safeTable}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      }
      if (!data.created_at) data.created_at = new Date().toISOString();
      data.updated_at = new Date().toISOString();

      const keys = Object.keys(data).filter(k => /^[a-zA-Z0-9_]+$/.test(k));
      const values = keys.map(k => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
      const placeholders = keys.map(() => '?').join(', ');
      const updateSet = keys
        .filter(k => k !== 'id')
        .map(k => `${k} = EXCLUDED.${k}`)
        .join(', ');

      const sql = updateSet
        ? `INSERT INTO ${safeTable} (${keys.join(', ')}) VALUES (${placeholders}) ON CONFLICT (id) DO UPDATE SET ${updateSet}`
        : `INSERT INTO ${safeTable} (${keys.join(', ')}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`;

      await runSql(sql, values);
      insertedRows.push(data);
    }

    const sanitizedOutput = sanitizeRows(insertedRows);
    res.json({ success: true, data: Array.isArray(body) ? sanitizedOutput : sanitizedOutput[0] });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.patch('/:table', async (req: Request, res: Response) => {
  try {
    const safeTable = resolveAllowedTable(req.params.table);
    if (!safeTable) return res.status(404).json({ success: false, error: 'Таблица не найдена.' });
    if (RESTRICTED_SYSTEM_TABLES.has(safeTable)) return res.status(403).json({ success: false, error: 'Доступ ограничен.' });

    const updates = req.body;
    if (!updates || typeof updates !== 'object') return res.status(400).json({ success: false, error: 'Invalid update payload' });

    const updateData = { ...updates, updated_at: new Date().toISOString() };
    const setClauses: string[] = [];
    const setParams: any[] = [];

    for (const [key, val] of Object.entries(updateData)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeKey || safeKey === 'id') continue;
      setClauses.push(`${safeKey} = ?`);
      setParams.push(typeof val === 'object' && val !== null ? JSON.stringify(val) : val);
    }
    if (setClauses.length === 0) return res.json({ success: true, message: 'No fields to update' });

    const whereClauses: string[] = [];
    const whereParams: any[] = [];
    for (const [key, value] of Object.entries(req.query)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeKey) continue;
      const strVal = String(value);
      if (strVal === 'null' || strVal === 'is.null') whereClauses.push(`${safeKey} IS NULL`);
      else if (strVal === 'not.null' || strVal === 'not.is.null') whereClauses.push(`${safeKey} IS NOT NULL`);
      else if (strVal.startsWith('eq.')) { whereClauses.push(`${safeKey} = ?`); whereParams.push(strVal.slice(3)); }
      else if (strVal.startsWith('neq.') || strVal.startsWith('ne.')) { whereClauses.push(`${safeKey} != ?`); whereParams.push(strVal.replace(/^(neq|ne)\./, '')); }
      else if (strVal.startsWith('in.')) {
        const inVals = strVal.slice(3).replace(/^\(|\)$/g, '').split(',');
        whereClauses.push(`${safeKey} IN (${inVals.map(() => '?').join(',')})`);
        whereParams.push(...inVals);
      } else { whereClauses.push(`${safeKey} = ?`); whereParams.push(strVal); }
    }

    if (whereClauses.length === 0 && updates.id) {
      whereClauses.push('id = ?');
      whereParams.push(updates.id);
    }
    if (whereClauses.length === 0) return res.status(400).json({ success: false, error: 'Filter condition or ID required' });

    await runSql(`UPDATE ${safeTable} SET ${setClauses.join(', ')} WHERE ${whereClauses.join(' AND ')}`, [...setParams, ...whereParams]);
    res.json({ success: true, updated: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:table', async (req: Request, res: Response) => {
  try {
    const safeTable = resolveAllowedTable(req.params.table);
    if (!safeTable) return res.status(404).json({ success: false, error: 'Таблица не найдена.' });
    if (RESTRICTED_SYSTEM_TABLES.has(safeTable)) return res.status(403).json({ success: false, error: 'Доступ ограничен.' });

    const whereClauses: string[] = [];
    const params: any[] = [];
    for (const [key, value] of Object.entries(req.query)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeKey) continue;
      const strVal = String(value);
      if (strVal === 'null' || strVal === 'is.null') whereClauses.push(`${safeKey} IS NULL`);
      else if (strVal === 'not.null' || strVal === 'not.is.null') whereClauses.push(`${safeKey} IS NOT NULL`);
      else if (strVal.startsWith('eq.')) { whereClauses.push(`${safeKey} = ?`); params.push(strVal.slice(3)); }
      else if (strVal.startsWith('neq.') || strVal.startsWith('ne.')) { whereClauses.push(`${safeKey} != ?`); params.push(strVal.replace(/^(neq|ne)\./, '')); }
      else if (strVal.startsWith('in.')) {
        const inVals = strVal.slice(3).replace(/^\(|\)$/g, '').split(',');
        whereClauses.push(`${safeKey} IN (${inVals.map(() => '?').join(',')})`);
        params.push(...inVals);
      } else { whereClauses.push(`${safeKey} = ?`); params.push(strVal); }
    }

    if (whereClauses.length === 0) return res.status(400).json({ success: false, error: 'Filter condition required for delete' });
    await runSql(`DELETE FROM ${safeTable} WHERE ${whereClauses.join(' AND ')}`, params);
    res.json({ success: true, deleted: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
