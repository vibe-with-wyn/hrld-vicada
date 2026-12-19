import {
  buildSessionCookie,
  createSessionToken,
  isAuthConfigured,
  isPortalAuthenticated,
  jsonResponse,
  verifyPortalPassword,
} from './_auth.js';

export async function GET(request: Request): Promise<Response> {
  try {
    return jsonResponse({
      authenticated: isPortalAuthenticated(request),
      configured: isAuthConfigured(),
      mode: 'vercel',
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message || 'Auth check failed' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthConfigured()) {
    return jsonResponse(
      { error: 'PORTAL_PASSWORD and PORTAL_SECRET must both be configured in Vercel.' },
      500
    );
  }

  let password = '';
  try {
    const body = (await request.json()) as { password?: string };
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  if (!verifyPortalPassword(password)) {
    return jsonResponse({ error: 'Incorrect password' }, 401);
  }

  const maxAge = 60 * 60 * 24 * 7;
  const token = createSessionToken(maxAge);

  return jsonResponse(
    { authenticated: true, mode: 'vercel' },
    200,
    { 'Set-Cookie': buildSessionCookie(token, maxAge) }
  );
}

export async function DELETE(): Promise<Response> {
  return jsonResponse(
    { authenticated: false },
    200,
    { 'Set-Cookie': buildSessionCookie('', 0) }
  );
}
