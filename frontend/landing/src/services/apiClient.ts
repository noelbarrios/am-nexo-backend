import type { ApiErrorPayload, ValidationFieldError } from '../types/api';
import { mapApiErrorMessage } from '../utils/validation';

export class ApiError extends Error {
  status: number;
  code: string;
  fields: ValidationFieldError[];

  constructor(status: number, code: string, message: string, fields: ValidationFieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export interface ApiClientConfig {
  fetchImpl?: typeof fetch;
  onSessionExpired?: () => void;
}

const AUTH_NO_REFRESH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/login/verify-pin',
  '/api/auth/register',
  '/api/auth/verify-email',
  '/api/auth/setup-2fa',
  '/api/auth/refresh',
]);

export class ApiClient {
  private fetchImpl: typeof fetch;
  private onSessionExpired?: () => void;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(config: ApiClientConfig = {}) {
    this.fetchImpl = config.fetchImpl ?? ((...args) => fetch(...args));
    this.onSessionExpired = config.onSessionExpired;
  }

  setOnSessionExpired(handler: (() => void) | undefined): void {
    this.onSessionExpired = handler;
  }

  private async tryRefreshToken(): Promise<boolean> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await this.fetchImpl('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({}),
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      skipRefresh?: boolean;
    } = {},
  ): Promise<T> {
    const method = options.method ?? 'GET';
    const fullPath = path.startsWith('/api') ? path : `/api${path}`;

    const execute = async (): Promise<Response> => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (method !== 'GET' && method !== 'DELETE') {
        headers['Content-Type'] = 'application/json';
      }

      return this.fetchImpl(fullPath, {
        method,
        credentials: 'include',
        headers,
        body:
          method !== 'GET' && method !== 'DELETE' && options.body !== undefined
            ? JSON.stringify(options.body)
            : undefined,
      });
    };

    let response: Response;
    try {
      response = await execute();
    } catch {
      throw new ApiError(
        0,
        'sin_conexion',
        'Sin conexión con el servidor. Mostrando datos guardados si están disponibles.',
      );
    }

    const canAttemptRefresh =
      response.status === 401 &&
      !options.skipRefresh &&
      !AUTH_NO_REFRESH_PATHS.has(fullPath);

    if (canAttemptRefresh) {
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
        try {
          response = await execute();
        } catch {
          throw new ApiError(
            0,
            'sin_conexion',
            'Error de red al reintentar después de renovar tu sesión.',
          );
        }
      } else {
        this.onSessionExpired?.();
      }
    }

    let payload: Record<string, unknown> | null = null;
    try {
      const text = await response.text();
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const mapped = mapApiErrorMessage(
        response.status,
        payload as Partial<ApiErrorPayload> | null,
      );
      throw new ApiError(response.status, mapped.code, mapped.message, mapped.fields);
    }

    return (payload ?? {}) as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown, skipRefresh = false): Promise<T> {
    return this.request<T>(path, { method: 'POST', body: body ?? {}, skipRefresh });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
