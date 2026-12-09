/**
 * Auth state: JWT stored in localStorage, exposed via a hook that notifies on change.
 */

import { useSyncExternalStore, useCallback } from 'react';

const TOKEN_KEY = 'pt-auth-token';
const USER_KEY = 'pt-auth-user';
const EVENT = 'pt-auth-change';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string; // 'admin' | 'trainer'
  isFirstLogin?: boolean;
}

interface AuthState {
  token: string | null;
  expiresAt: number | null;
  user: AuthUser | null;
}

function readState(): AuthState {
  if (typeof window === 'undefined') return { token: null, expiresAt: null, user: null };
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  let user: AuthUser | null = null;
  let expiresAt: number | null = null;
  if (rawUser) {
    try {
      const parsed = JSON.parse(rawUser) as AuthState;
      user = parsed.user;
      expiresAt = parsed.expiresAt;
    } catch { /* ignore */ }
  }
  return { token, expiresAt, user };
}

// Cached state so useSyncExternalStore's getSnapshot returns stable references.
let cached: AuthState = readState();

function subscribe(cb: () => void) {
  const handler = () => {
    cached = readState();
    cb();
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

function notify() {
  cached = readState();
  window.dispatchEvent(new Event(EVENT));
}

export const authStore = {
  set(data: { token: string; expiresAt: number; user: AuthUser }): void {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify({ user: data.user, expiresAt: data.expiresAt }));
    notify();
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    notify();
  },
};

/** Synchronous token accessor for non-React code (e.g. apiFetch). */
export function getToken(): string | null {
  return cached.token;
}

export function useAuth() {
  const state = useSyncExternalStore(subscribe, () => cached, () => cached);
  const logout = useCallback(() => authStore.clear(), []);
  return {
    token: state.token,
    user: state.user,
    isAuthenticated: !!state.token,
    isAdmin: state.user?.role === 'admin',
    isFirstLogin: state.user?.isFirstLogin === true,
    logout,
  };
}
