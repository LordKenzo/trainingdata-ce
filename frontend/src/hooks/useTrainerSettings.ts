import { useEffect, useState } from 'react';
import type { TrainerProfile } from '../types';

export interface TrainerSettings extends TrainerProfile {
  logoDataUrl?: string; // base64 uploaded image
  passwordHash?: string; // placeholder for mockup
  avatarUrl?: string; // URL foto profilo
}

const BASE_STORAGE_KEY = 'pt-trainer-settings';

const DEFAULT_TRAINER: TrainerProfile = {
  name: 'Personal Trainer',
  email: '',
  phone: '',
  logoInitials: 'PT',
  signature: '',
};

function getCurrentUserId(): string | null {
  try {
    const raw = localStorage.getItem('pt-auth-user');
    if (raw) return (JSON.parse(raw) as { user?: { id?: string } }).user?.id ?? null;
  } catch { /* noop */ }
  return null;
}

function storageKey(): string {
  const uid = getCurrentUserId();
  return uid ? `${BASE_STORAGE_KEY}-${uid}` : BASE_STORAGE_KEY;
}

function load(): TrainerSettings {
  try {
    const raw = localStorage.getItem(storageKey());
    if (raw) return JSON.parse(raw);
  } catch {
    /* noop */
  }
  return { ...DEFAULT_TRAINER };
}

function save(s: TrainerSettings) {
  localStorage.setItem(storageKey(), JSON.stringify(s));
  window.dispatchEvent(new CustomEvent('pt-settings-changed'));
}

export function useTrainerSettings(): [TrainerSettings, (s: TrainerSettings) => void] {
  const [settings, setSettings] = useState<TrainerSettings>(load);

  useEffect(() => {
    // Reload when settings change OR when the auth user changes (login/logout)
    const onChange = () => setSettings(load());
    window.addEventListener('pt-settings-changed', onChange);
    window.addEventListener('pt-auth-change', onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener('pt-settings-changed', onChange);
      window.removeEventListener('pt-auth-change', onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  return [
    settings,
    (s) => {
      save(s);
      setSettings(s);
    },
  ];
}
