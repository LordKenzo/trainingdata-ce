/**
 * Tema chiaro/scuro.
 *
 * La preferenza (chiaro, scuro, sistema) vive nel browser e vale per tutta l'app,
 * tranne le pagine che restano sempre chiare: la landing pubblica (design di
 * marketing proprio) e la pagina di stampa (anteprima PDF).
 * Tenere allineato l'elenco con lo script inline di index.html (evita il lampo).
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'td-theme';
/** Pagine sempre chiare (landing, stampa). */
export const LIGHT_ONLY_ROUTES: RegExp[] = [/^\/$/];

const EVENT = 'td-theme-change';

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function setThemePreference(pref: ThemePreference): void {
  try { localStorage.setItem(THEME_STORAGE_KEY, pref); } catch { /* storage non disponibile */ }
  window.dispatchEvent(new Event(EVENT));
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function isThemedRoute(pathname: string): boolean {
  return !LIGHT_ONLY_ROUTES.some((re) => re.test(pathname));
}

export function resolveTheme(pref: ThemePreference, pathname: string): ResolvedTheme {
  if (!isThemedRoute(pathname)) return 'light';
  return pref === 'system' ? systemTheme() : pref;
}

/** Tiene data-theme su <html> allineato a preferenza, sistema e pagina corrente. */
export function ThemeSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(getThemePreference(), pathname);
    };
    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener('change', apply);
    window.addEventListener(EVENT, apply);
    window.addEventListener('storage', apply);
    return () => {
      mq?.removeEventListener('change', apply);
      window.removeEventListener(EVENT, apply);
      window.removeEventListener('storage', apply);
    };
  }, [pathname]);
  return null;
}

/** Tema effettivo della pagina (per i colori dei grafici, che non leggono il CSS). */
export function useResolvedTheme(): ResolvedTheme {
  const read = (): ResolvedTheme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [theme, setTheme] = useState<ResolvedTheme>(read);
  useEffect(() => {
    const obs = new MutationObserver(() => setTheme(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return theme;
}

/** Preferenza modificabile (pagina Impostazioni). */
export function useThemePreference(): [ThemePreference, (p: ThemePreference) => void] {
  const [pref, setPref] = useState<ThemePreference>(getThemePreference);
  useEffect(() => {
    const sync = () => setPref(getThemePreference());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [pref, (p) => { setThemePreference(p); setPref(p); }];
}
