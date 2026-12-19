import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'hrld_portal_session';

/**
 * Checks whether both required portal auth environment variables are present.
 */
export function isAuthConfigured(): boolean {
  return Boolean(process.env.PORTAL_PASSWORD && process.env.PORTAL_SECRET);
}

function getRequiredSecret(): string {
  const secret = process.env.PORTAL_SECRET;
  if (!secret) {
    throw new Error('PORTAL_SECRET is not configured in Vercel Environment Variables.');
  }
  return secret;
}

export function safeEqual(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr, 'utf8');
  const b = Buffer.from(bStr, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyPortalPassword(input: string): boolean {
  const expected = process.env.PORTAL_PASSWORD;
  if (!expected || !input) return false;
  return safeEqual(input, expected);
}

export function createSessionToken(ttlSeconds = 60 * 60 * 24 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = String(exp);
  const sig = createHmac('sha256', getRequiredSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function isPortalAuthenticated(request: Request): boolean {
  if (!isAuthConfigured()) return false;
  const header = request.headers.get('cookie') || '';
  const match = header
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return false;

  const token = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const expectedSig = createHmac('sha256', getRequiredSecret()).update(payload).digest('base64url');
  return safeEqual(sig, expectedSig);
}

export function buildSessionCookie(token: string, maxAge: number): string {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
    maxAge <= 0 ? 'Expires=Thu, 01 Jan 1970 00:00:00 GMT' : '',
    isProd ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}
