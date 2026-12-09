/**
 * Thin fetch wrapper for the backend API.
 * Base URL from VITE_API_URL (see frontend/.env).
 * Attaches the JWT if present; on 401 clears auth so UI can redirect to /login.
 */

import { getToken, authStore } from '../hooks/useAuth';
import { toast } from '../components/Toast';

type ApiFetchInit = RequestInit & { silent?: boolean };

const BASE_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '')).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  body?: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export class QuotaExceededError extends Error {
  resource: string;
  constructor(message: string, resource: string) {
    super(message);
    this.name = 'QuotaExceededError';
    this.resource = resource;
  }
}

export async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<T> {
  const { silent, ...fetchInit } = init;
  const url = `${BASE_URL}${path}`;
  const token = getToken();
  const isLogin = path.startsWith('/api/auth/login');

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchInit,
      headers: {
        'Accept': 'application/json',
        ...(fetchInit.body && !(fetchInit.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(fetchInit.headers ?? {}),
      },
    });
  } catch (e) {
    const msg = `Impossibile raggiungere il server — backend offline o connessione assente`;
    if (!silent) toast.error(msg);
    throw new ApiError(0, `${msg} (${(e as Error).message})`);
  }

  const text = await res.text();
  const body = text ? JSON.parse(text) : null;

  if (res.status === 401) {
    // Drop the stale token so the UI redirects to /login.
    // Exception: /api/auth/login itself — don't clobber on failed login attempts.
    if (!isLogin) {
      authStore.clear();
    }
  }

  if (res.status === 402) {
    // Quota exceeded — payment required (handled by UpgradeRequiredModal, no toast)
    const msg = (body && typeof body === 'object' && 'error' in body)
      ? String((body as { error: unknown }).error)
      : 'Quota esaurita';
    const resource = (body && typeof body === 'object' && 'resource' in body)
      ? String((body as { resource: unknown }).resource)
      : 'unknown';
    throw new QuotaExceededError(msg, resource);
  }

  if (!res.ok) {
    const msg = (body && typeof body === 'object' && 'error' in body)
      ? String((body as { error: unknown }).error)
      : `HTTP ${res.status} su ${path}`;
    // 401 → redirect to login (no toast)
    // 403 → handled by each page with its own upgrade/permission UI (no toast)
    // Callers can always pass `silent: true` to opt out of toasts entirely.
    if (!silent && res.status !== 401 && res.status !== 403 && !isLogin) {
      toast.error(msg);
    }
    throw new ApiError(res.status, msg, body);
  }

  if (body && typeof body === 'object' && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export { BASE_URL };
