/** Corsa e sprint: tempi, passo e distanze. */

/** "45", "1:24", "01:24", "1:02:30" → secondi (null se non valido). */
export function parseClock(text: string | null | undefined): number | null {
  const v = (text ?? '').trim().replace(',', '.');
  if (!v) return null;
  if (/^\d+(\.\d+)?$/.test(v)) return Math.round(Number(v));
  const parts = v.split(':');
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.slice(1).some((n) => n > 59)) return null;
  return nums.reduce((acc, n) => acc * 60 + n, 0);
}

/** Secondi → "1:24" o "1:02:30". */
export function fmtClock(sec: number | null | undefined): string {
  if (sec == null || Number.isNaN(sec)) return '';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** Passo in secondi al km. */
export function paceSecKm(distanceM: number | null | undefined, timeSec: number | null | undefined): number | null {
  if (!distanceM || !timeSec || distanceM <= 0 || timeSec <= 0) return null;
  return Math.round(timeSec / (distanceM / 1000));
}

/** Passo leggibile: 4'10"/km. */
export function fmtPace(secKm: number | null | undefined): string {
  if (!secKm) return '';
  const m = Math.floor(secKm / 60);
  const s = String(Math.round(secKm % 60)).padStart(2, '0');
  return `${m}'${s}"/km`;
}

/** 400 → "400 m", 5000 → "5 km", 1500 → "1,5 km". */
export function fmtDistance(m: number | null | undefined): string {
  if (!m) return '';
  if (m >= 1000) return `${String(Math.round((m / 1000) * 100) / 100).replace('.', ',')} km`;
  return `${m} m`;
}
