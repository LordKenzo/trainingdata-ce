import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

declare const __BUILD_ID__: string;

const CHECK_EVERY_MS = 60_000;

/**
 * Dopo un deploy, una scheda già aperta ha in memoria il vecchio index.js (con le
 * traduzioni vecchie) ma scarica i chunk delle pagine nuovi: chiavi i18n grezze e
 * incoerenze. A ogni cambio pagina (al massimo una volta al minuto) confronta la build
 * in esecuzione con /version.json e, se è cambiata, ricarica la pagina.
 */
export function useBuildVersionGuard() {
  const { pathname } = useLocation();
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const now = Date.now();
    if (now - lastCheck.current < CHECK_EVERY_MS) return;
    lastCheck.current = now;
    fetch('/version.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: { build?: string } | null) => {
        if (v?.build && v.build !== __BUILD_ID__) window.location.reload();
      })
      .catch(() => { /* offline o file assente: nessuna azione */ });
  }, [pathname]);
}
