// Time utilities: convert between seconds and mm:ss

export function secToMmSs(sec: number | undefined | null): string {
  if (sec == null || isNaN(sec)) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function mmSsToSec(mmss: string | null | undefined): number | null {
  // Le righe importate da testo possono avere i campi mm:ss non valorizzati
  if (!mmss) return null;
  const m = mmss.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const mm = parseInt(m[1], 10);
  const ss = parseInt(m[2], 10);
  if (ss > 59) return null;
  return mm * 60 + ss;
}

export function secToShort(sec: number | undefined | null): string {
  if (sec == null) return '—';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m}m` : `${m}m${s}s`;
}
