import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sandboxStore } from './server/sandboxStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const FASTAPI_URL = (process.env.FASTAPI_URL ?? 'http://localhost:8000').replace(/\/$/, '');
const SANDBOX_FALLBACK = process.env.SANDBOX_FALLBACK !== 'false';

const ACCESS_COOKIE = 'am_nexo_access';
const REFRESH_COOKIE = 'am_nexo_refresh';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
  return req.secure || proto === 'https';
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSeconds: number,
  https: boolean,
): string {
  const base = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly`;
  return https
    ? `${base}; Secure; SameSite=None; Partitioned`
    : `${base}; SameSite=Lax`;
}

function setAuthCookies(
  req: express.Request,
  res: express.Response,
  accessToken: string,
  refreshToken: string,
  expiresIn = 900,
): void {
  const https = isHttpsRequest(req);
  res.setHeader('Set-Cookie', [
    buildCookieString(ACCESS_COOKIE, accessToken, expiresIn, https),
    buildCookieString(REFRESH_COOKIE, refreshToken, 60 * 60 * 24 * 7, https),
  ]);
}

function clearAuthCookies(req: express.Request, res: express.Response): void {
  const https = isHttpsRequest(req);
  res.setHeader('Set-Cookie', [
    buildCookieString(ACCESS_COOKIE, '', 0, https),
    buildCookieString(REFRESH_COOKIE, '', 0, https),
  ]);
}

function verifyMutationOrigin(req: express.Request): boolean {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function callBackend(
  method: string,
  backendPath: string,
  body: Record<string, unknown>,
  bearerToken?: string,
  query?: Record<string, string>,
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ status: number; data: any }> {
  const search = query && Object.keys(query).length > 0
    ? `?${new URLSearchParams(query).toString()}`
    : '';
  const targetUrl = `${FASTAPI_URL}${backendPath}${search}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (method !== 'GET' && method !== 'DELETE') {
    headers['Content-Type'] = 'application/json';
  }
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body: method !== 'GET' && method !== 'DELETE' ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const text = await upstream.text();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = {
        error: {
          code: 'error_servidor',
          message: 'Respuesta inválida del servidor principal.',
        },
      };
    }

    // If an unrelated service occupies :8000 (e.g. sandbox container service returning string error),
    // transparently fall back to the local AM NEXO sandbox store when enabled.
    if (SANDBOX_FALLBACK && parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      const sandbox = sandboxStore.handleRequest(method, backendPath, body, bearerToken, query);
      return { status: sandbox.status, data: sandbox.body };
    }

    return { status: upstream.status, data: parsed };
  } catch {
    if (!SANDBOX_FALLBACK) {
      return {
        status: 503,
        data: {
          error: {
            code: 'servicio_no_disponible',
            message: 'No pudimos conectar con el servidor de AM NEXO. Intenta en unos segundos.',
          },
        },
      };
    }
    const sandbox = sandboxStore.handleRequest(method, backendPath, body, bearerToken, query);
    return { status: sandbox.status, data: sandbox.body };
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', (req, res, next) => {
    if (!verifyMutationOrigin(req)) {
      res.status(403).json({
        error: {
          code: 'origen_no_permitido',
          message: 'Solicitud bloqueada por validación de origen.',
        },
      });
      return;
    }
    next();
  });

  // GET /api/auth/session -> quiet session bootstrap (attempts refresh if access cookie expired)
  app.get('/api/auth/session', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const accessToken = cookies[ACCESS_COOKIE];
    const refreshToken = cookies[REFRESH_COOKIE];

    if (accessToken) {
      const meResult = await callBackend('GET', '/auth/me', {}, accessToken);
      if (meResult.status >= 200 && meResult.status < 300) {
        res.status(200).json({ authenticated: true, user: meResult.data });
        return;
      }
    }

    if (refreshToken) {
      const refreshResult = await callBackend('POST', '/auth/refresh', {
        refresh_token: refreshToken,
      });
      if (refreshResult.status >= 200 && refreshResult.status < 300) {
        const nextAccess = String(refreshResult.data.access_token ?? '');
        const nextRefresh = String(refreshResult.data.refresh_token ?? refreshToken);
        const expiresIn = Number(refreshResult.data.expires_in ?? 900);
        if (nextAccess) {
          setAuthCookies(req, res, nextAccess, nextRefresh, expiresIn);
          const meResult = await callBackend('GET', '/auth/me', {}, nextAccess);
          if (meResult.status >= 200 && meResult.status < 300) {
            res.status(200).json({ authenticated: true, user: meResult.data });
            return;
          }
        }
      }
      clearAuthCookies(req, res);
    }

    res.status(200).json({ authenticated: false, user: null });
  });

  // POST /api/auth/login (Paso 1)
  app.post('/api/auth/login', async (req, res) => {
    const result = await callBackend('POST', '/auth/login', req.body ?? {});
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/login/verify-pin (Paso 2 -> set httpOnly cookies)
  app.post('/api/auth/login/verify-pin', async (req, res) => {
    const result = await callBackend('POST', '/auth/login/verify-pin', req.body ?? {});
    if (result.status >= 200 && result.status < 300) {
      const access = String(result.data.access_token ?? '');
      const refresh = String(result.data.refresh_token ?? '');
      const expiresIn = Number(result.data.expires_in ?? 900);
      if (access && refresh) {
        setAuthCookies(req, res, access, refresh, expiresIn);
      }
      const { access_token: _a, refresh_token: _r, ...safePayload } = result.data;
      res.status(result.status).json({ ...safePayload, authenticated: true });
      return;
    }
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/register
  app.post('/api/auth/register', async (req, res) => {
    const result = await callBackend('POST', '/auth/register', req.body ?? {});
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/verify-email
  app.post('/api/auth/verify-email', async (req, res) => {
    const result = await callBackend('POST', '/auth/verify-email', req.body ?? {});
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/setup-2fa -> set httpOnly cookies
  app.post('/api/auth/setup-2fa', async (req, res) => {
    const result = await callBackend('POST', '/auth/setup-2fa', req.body ?? {});
    if (result.status >= 200 && result.status < 300) {
      const access = String(result.data.access_token ?? '');
      const refresh = String(result.data.refresh_token ?? '');
      const expiresIn = Number(result.data.expires_in ?? 900);
      if (access && refresh) {
        setAuthCookies(req, res, access, refresh, expiresIn);
      }
      const { access_token: _a, refresh_token: _r, ...safePayload } = result.data;
      res.status(result.status).json({ ...safePayload, authenticated: true });
      return;
    }
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/refresh -> reads refresh httpOnly cookie and rotates cookies
  app.post('/api/auth/refresh', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const refreshToken = cookies[REFRESH_COOKIE];
    if (!refreshToken) {
      clearAuthCookies(req, res);
      res.status(401).json({
        error: {
          code: 'refresh_invalido',
          message: 'No hay sesión activa para renovar.',
        },
      });
      return;
    }

    const result = await callBackend('POST', '/auth/refresh', { refresh_token: refreshToken });
    if (result.status >= 200 && result.status < 300) {
      const access = String(result.data.access_token ?? '');
      const refresh = String(result.data.refresh_token ?? refreshToken);
      const expiresIn = Number(result.data.expires_in ?? 900);
      if (access) {
        setAuthCookies(req, res, access, refresh, expiresIn);
      }
      res.status(200).json({ authenticated: true, expires_in: expiresIn });
      return;
    }

    clearAuthCookies(req, res);
    res.status(result.status).json(result.data);
  });

  // POST /api/auth/logout
  app.post('/api/auth/logout', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const accessToken = cookies[ACCESS_COOKIE];
    if (accessToken) {
      await callBackend('POST', '/auth/logout', {}, accessToken);
    }
    clearAuthCookies(req, res);
    res.status(200).json({ message: 'Sesión cerrada correctamente.' });
  });

  // Authenticated proxy for /api/auth/me, /api/social-accounts*, /api/tasks*
  app.all(['/api/auth/me', '/api/social-accounts', '/api/social-accounts/*', '/api/tasks', '/api/tasks/*'], async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const accessToken = cookies[ACCESS_COOKIE];
    const backendPath = req.path.replace(/^\/api/, '');

    const query: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.query)) {
      if (typeof v === 'string') query[k] = v;
    }

    const result = await callBackend(
      req.method,
      backendPath,
      (req.body ?? {}) as Record<string, unknown>,
      accessToken,
      query,
    );
    res.status(result.status).json(result.data);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AM NEXO BFF server listening on http://localhost:${PORT}`);
  });
}

startServer();
