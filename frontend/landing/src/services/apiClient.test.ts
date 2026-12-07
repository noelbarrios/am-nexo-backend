import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, ApiError } from '../services/apiClient';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('ApiClient refreshes once for concurrent 401 responses and retries', async () => {
  let meCalls = 0;
  let refreshCalls = 0;

  const client = new ApiClient({
    fetchImpl: async (input) => {
      const url = String(input);
      if (url === '/api/auth/refresh') {
        refreshCalls += 1;
        return jsonResponse(200, { authenticated: true });
      }
      if (url === '/api/auth/me') {
        meCalls += 1;
        if (meCalls <= 2) {
          return jsonResponse(401, {
            error: { code: 'sesion_expirada', message: 'Token expirado' },
          });
        }
        return jsonResponse(200, { id: 'usr-1', display_name: 'Noel' });
      }
      return jsonResponse(404, {});
    },
  });

  const [res1, res2] = await Promise.all([
    client.get<{ display_name: string }>('/auth/me'),
    client.get<{ display_name: string }>('/auth/me'),
  ]);

  assert.equal(refreshCalls, 1);
  assert.equal(res1.display_name, 'Noel');
  assert.equal(res2.display_name, 'Noel');
});

test('ApiClient triggers onSessionExpired when refresh fails', async () => {
  let expiredCalled = false;

  const client = new ApiClient({
    onSessionExpired: () => {
      expiredCalled = true;
    },
    fetchImpl: async (input) => {
      const url = String(input);
      if (url === '/api/auth/refresh') {
        return jsonResponse(401, {
          error: { code: 'refresh_invalido', message: 'Refresh inválido' },
        });
      }
      return jsonResponse(401, {
        error: { code: 'sesion_expirada', message: 'Sesión expirada' },
      });
    },
  });

  await assert.rejects(
    () => client.get('/tasks/available'),
    (err: unknown) => err instanceof ApiError && err.status === 401,
  );
  assert.equal(expiredCalled, true);
});

test('ApiClient does not auto-refresh on login endpoints', async () => {
  let refreshCalled = false;

  const client = new ApiClient({
    fetchImpl: async (input) => {
      const url = String(input);
      if (url === '/api/auth/refresh') {
        refreshCalled = true;
      }
      return jsonResponse(401, {
        error: { code: 'credenciales_invalidas', message: 'Credenciales inválidas' },
      });
    },
  });

  await assert.rejects(
    () => client.post('/auth/login', { email: 'a@b.com', password: 'x' }),
    (err: unknown) => err instanceof ApiError && err.code === 'credenciales_invalidas',
  );
  assert.equal(refreshCalled, false);
});
