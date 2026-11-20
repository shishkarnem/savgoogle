import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

const ADMIN_COOKIE_NAME = 'sav_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Ephemeral + env-seeded HMAC secret so forged client tokens are rejected
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || `${process.env.PROTALK_USER_ID || 'sav-pro-talk'}_${EPHEMERAL_SECRET}`;
}

export function createAdminSessionToken(): string {
  const payload = JSON.stringify({
    role: 'system_admin',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex')
  });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  try {
    const expectedSig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'system_admin' || typeof payload.exp !== 'number') return false;
    return payload.exp > Date.now();
  } catch {
    return false;
  }
}

function extractCookieToken(req: Request): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === ADMIN_COOKIE_NAME) {
        try {
          return decodeURIComponent(v);
        } catch {
          return v;
        }
      }
    }
  }
  return null;
}

export function extractAdminTokenFromRequest(req: Request): string | null {
  const headerToken = req.headers['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) return headerToken.trim();

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }

  return extractCookieToken(req);
}

export function isAdminRequestAuthenticated(req: Request): boolean {
  const token = extractAdminTokenFromRequest(req);
  return verifyAdminSessionToken(token);
}

export function issueAdminSessionCookie(res: Response): string {
  const token = createAdminSessionToken();
  const reqProto = res.req?.protocol || '';
  const xfProto = String(res.req?.headers?.['x-forwarded-proto'] || '');
  const isHttps = Boolean(res.req?.secure || reqProto === 'https' || xfProto.includes('https'));
  res.cookie(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge: SESSION_TTL_MS
  });
  return token;
}

export function clearAdminSessionCookie(res: Response): void {
  res.clearCookie(ADMIN_COOKIE_NAME, { path: '/' });
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  if (isAdminRequestAuthenticated(req)) {
    return next();
  }
  return res.status(401).json({
    success: false,
    code: 'ADMIN_UNAUTHORIZED',
    error: 'Требуется авторизация системного администратора.'
  });
}
