/**
 * Formati di blocco (EMOM, AMRAP, Tabata, For Time, intervalli): parametri,
 * riepilogo testuale e sequenza delle fasi del timer. Logica pura, senza React.
 */

export type BlockFormat = 'standard' | 'emom' | 'amrap' | 'tabata' | 'for_time' | 'intervals';

export const BLOCK_FORMATS: BlockFormat[] = ['standard', 'emom', 'amrap', 'tabata', 'for_time', 'intervals'];

export interface BlockParams {
  format: BlockFormat;
  rounds: number;
  intervalSec?: number | null;
  durationSec?: number | null;
  workSec?: number | null;
  restSec?: number | null;
}

/** Valori proposti quando si sceglie un formato. */
export const BLOCK_DEFAULTS: Record<BlockFormat, Partial<BlockParams>> = {
  standard: {},
  emom: { intervalSec: 60, durationSec: 600 },
  amrap: { durationSec: 600 },
  tabata: { workSec: 20, restSec: 10, rounds: 8 },
  for_time: { rounds: 3, durationSec: 900 },
  intervals: { workSec: 40, restSec: 20, rounds: 6 },
};

/** Secondi leggibili: 45" · 1' · 1'30". */
export function fmtSec(sec: number | null | undefined): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${r}"`;
  return r ? `${m}'${String(r).padStart(2, '0')}"` : `${m}'`;
}

/** mm:ss per il display del timer. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Riepilogo del blocco, es. "EMOM 10' · ogni 1'", "Tabata 8 × 20"/10"". */
export function blockSummary(p: BlockParams, t: (k: string, o?: Record<string, unknown>) => string): string {
  switch (p.format) {
    case 'emom':
      return t('block.summary_emom', { total: fmtSec(p.durationSec), every: fmtSec(p.intervalSec) });
    case 'amrap':
      return t('block.summary_amrap', { total: fmtSec(p.durationSec) });
    case 'tabata':
      return t('block.summary_tabata', { rounds: p.rounds, work: fmtSec(p.workSec), rest: fmtSec(p.restSec) });
    case 'intervals':
      return t('block.summary_intervals', { rounds: p.rounds, work: fmtSec(p.workSec), rest: fmtSec(p.restSec) });
    case 'for_time':
      return p.durationSec
        ? t('block.summary_for_time_cap', { rounds: p.rounds, cap: fmtSec(p.durationSec) })
        : t('block.summary_for_time', { rounds: p.rounds });
    default:
      return '';
  }
}

export type Phase = 'prepare' | 'work' | 'rest';

export interface Segment {
  phase: Phase;
  sec: number;
  /** Round (da 1); 0 per la preparazione. */
  round: number;
  /** Esercizio del momento (EMOM e intervalli alternano gli esercizi), null = tutti. */
  exerciseIndex: number | null;
}

export const PREPARE_SEC = 10;

/**
 * Sequenza delle fasi. For Time e AMRAP sono un'unica fase di lavoro
 * (For Time conta in avanti fino al tempo limite; senza limite: 60').
 */
export function buildSegments(p: BlockParams, exerciseCount: number): Segment[] {
  const segs: Segment[] = [{ phase: 'prepare', sec: PREPARE_SEC, round: 0, exerciseIndex: null }];
  const n = Math.max(1, exerciseCount);
  if (p.format === 'emom') {
    const every = Math.max(10, p.intervalSec || 60);
    const rounds = Math.max(1, Math.floor((p.durationSec || every) / every));
    for (let r = 0; r < rounds; r++) segs.push({ phase: 'work', sec: every, round: r + 1, exerciseIndex: r % n });
  } else if (p.format === 'tabata' || p.format === 'intervals') {
    const rounds = Math.max(1, p.rounds || 1);
    for (let r = 0; r < rounds; r++) {
      segs.push({ phase: 'work', sec: Math.max(1, p.workSec || 20), round: r + 1, exerciseIndex: r % n });
      if (r < rounds - 1 && (p.restSec ?? 0) > 0) segs.push({ phase: 'rest', sec: p.restSec!, round: r + 1, exerciseIndex: (r + 1) % n });
    }
  } else if (p.format === 'amrap') {
    segs.push({ phase: 'work', sec: Math.max(1, p.durationSec || 600), round: 1, exerciseIndex: null });
  } else if (p.format === 'for_time') {
    segs.push({ phase: 'work', sec: p.durationSec || 3600, round: 1, exerciseIndex: null });
  }
  return segs;
}

export interface TimerState {
  index: number;
  segment: Segment;
  /** Secondi rimanenti nella fase. */
  remaining: number;
  /** Secondi dall'inizio del lavoro (esclusa la preparazione). */
  elapsedWork: number;
  done: boolean;
}

/** Stato del timer dopo `elapsedMs` dall'avvio. */
export function timerState(segs: Segment[], elapsedMs: number): TimerState {
  let t = Math.max(0, elapsedMs) / 1000;
  const prep = segs[0]?.phase === 'prepare' ? segs[0].sec : 0;
  const elapsedWork = Math.max(0, elapsedMs / 1000 - prep);
  for (let i = 0; i < segs.length; i++) {
    if (t < segs[i].sec) return { index: i, segment: segs[i], remaining: segs[i].sec - t, elapsedWork, done: false };
    t -= segs[i].sec;
  }
  const last = segs[segs.length - 1];
  return { index: segs.length - 1, segment: last, remaining: 0, elapsedWork, done: true };
}

export const totalSeconds = (segs: Segment[]) => segs.reduce((n, s) => n + s.sec, 0);

export interface BlockResultLike {
  roundsDone?: number | null;
  extraReps?: number | null;
  timeSec?: number | null;
  completed: boolean;
}

/** Risultato in breve, es. "7 round + 5 rip.", "Tempo 08:42", "Completato". */
export function blockResultText(format: BlockFormat, r: BlockResultLike, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (format === 'amrap') return t('block.res_amrap', { rounds: r.roundsDone ?? 0, reps: r.extraReps ?? 0 });
  if (format === 'for_time') {
    if (r.timeSec != null && r.completed) return t('block.res_time', { time: clock(r.timeSec) });
    return t('block.res_cap', { rounds: r.roundsDone ?? 0 });
  }
  return r.completed ? t('block.res_done') : t('block.res_not_done');
}

