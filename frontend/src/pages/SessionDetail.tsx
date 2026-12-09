import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Loader2, ChevronDown, Check } from 'lucide-react';
import { useSession } from '../api/queries';
import { useUpdateSession } from '../api/mutations';
import { useConfirm } from '../hooks/useConfirm';
import { formatDateIt } from '../lib/utils';
import { secToMmSs } from '../lib/time';
import type { Client, LoadType, Session, SessionStatus } from '../types';
import { blockSummary } from '../lib/blockFormat';
import { fmtClock, fmtDistance, fmtPace } from '../lib/pace';

const STATUS_MAP: Record<string, { icon: string; color: string; statusKey: string }> = {
  ok:      { icon: '✅', color: 'bg-good-bg text-good', statusKey: 'exercise_status_ok' },
  warning: { icon: '⚠️', color: 'bg-warn-bg text-warn',   statusKey: 'exercise_status_warning' },
  fail:    { icon: '❌', color: 'bg-bad-bg text-bad',        statusKey: 'exercise_status_fail' },
};

const SESSION_STATUS_BADGE: Record<string, { statusKey: string; color: string }> = {
  effettuata:    { statusKey: 'status_effettuata',    color: 'bg-good-bg text-good' },
  da_effettuare: { statusKey: 'status_da_effettuare', color: 'bg-surface-2 text-link' },
  bozza:         { statusKey: 'status_bozza',         color: 'bg-surface-2 text-fg-muted' },
};

// ── StatusBadge ───────────────────────────────────────────────────────────────
const STATUS_OPTIONS: { key: SessionStatus; statusKey: string; dot: string }[] = [
  { key: 'bozza',         statusKey: 'status_bozza',         dot: 'bg-fg-muted' },
  { key: 'da_effettuare', statusKey: 'status_da_effettuare', dot: 'bg-blue-500' },
  { key: 'effettuata',    statusKey: 'status_effettuata',    dot: 'bg-emerald-500' },
  { key: 'cancellata',    statusKey: 'status_cancellata',    dot: 'bg-red-500' },
];

function StatusBadge({ session, onUpdate, isPending }: { session: Session; onUpdate: (s: SessionStatus) => void; isPending: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const confirm = useConfirm();
  const sb = SESSION_STATUS_BADGE[session.status] ?? SESSION_STATUS_BADGE.effettuata;

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const handleSelect = async (key: SessionStatus) => {
    if (key === session.status) { setOpen(false); return; }
    if (key === 'cancellata') {
      const ok = await confirm({ title: t('session.status_confirm_cancel'), message: t('session.status_confirm_cancel_msg'), danger: true });
      if (!ok) return;
    }
    setOpen(false);
    onUpdate(key);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        disabled={isPending}
        className={`badge ${sb.color} cursor-pointer hover:opacity-75 flex items-center gap-1 transition-opacity`}
      >
        {isPending ? <Loader2 size={10} className="animate-spin" /> : null}
        {t(`session.${sb.statusKey}`)}
        <ChevronDown size={10} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-20 bg-surface border border-line rounded-xl shadow-lg py-1 min-w-[160px]">
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt.key)}
              className="w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 hover:bg-surface-2"
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`} />
              <span className={opt.key === session.status ? 'font-semibold' : ''}>{t(`session.${opt.statusKey}`)}</span>
              {opt.key === session.status && <Check size={12} className="ml-auto text-link" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function loadSummary(loadType: LoadType, ex: {
  durationSec?: number; workSec?: number; restSec?: number;
  sets?: number; reps?: number; laps?: number; weightKg?: number; loadText?: string; loadPercent?: number;
  distanceM?: number; paceSecKm?: number;
}, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const parts: string[] = [];
  if (loadType === 'duration') {
    parts.push(secToMmSs(ex.durationSec) || '—');
  } else if (loadType === 'interval') {
    parts.push(`${secToMmSs(ex.workSec)} / ${secToMmSs(ex.restSec)}`);
  } else if (loadType === 'load') {
    if (ex.sets || ex.reps) parts.push(ex.sets ? `${ex.sets}×${ex.reps ?? '?'}` : `${ex.reps}`);
  } else if (loadType === '1rm_percent') {
    if (ex.sets || ex.reps) parts.push(ex.sets ? `${ex.sets}×${ex.reps ?? '?'}` : `${ex.reps}`);
    if (ex.loadPercent) parts.push(`${ex.loadPercent}% 1-RM`);
  } else if (loadType === 'distance') {
    const reps = ex.sets && ex.sets > 1 ? `${ex.sets} × ` : '';
    parts.push(`${reps}${fmtDistance(ex.distanceM) || '?'}`);
    if (ex.durationSec) parts.push(fmtClock(ex.durationSec));
    if (ex.paceSecKm) parts.push(fmtPace(ex.paceSecKm));
    if (ex.restSec) parts.push(`rec ${fmtClock(ex.restSec)}`);
  } else if (loadType === 'laps') {
    parts.push(t('session.detail_laps_unit', { n: ex.laps ?? '?' }));
  }
  if (ex.weightKg) parts.push(`${ex.weightKg}kg`);
  if (ex.loadText) parts.push(ex.loadText);
  return parts.join(' · ') || '—';
}

// Maps a LoadType to its translation key under `session.*`
const LOAD_TYPE_KEY: Record<LoadType, string> = {
  duration:    'load_type_duration',
  interval:    'load_type_interval',
  load:        'load_type_load',
  laps:        'load_type_laps',
  '1rm_percent': 'load_type_1rm',
  distance:    'load_type_distance',
};

interface SessionWithRelations {
  client?: Client;
}

export default function SessionDetail() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const nav = useNavigate();
  const { data: session, isLoading, error } = useSession(slug);
  const updateSession = useUpdateSession();

  if (isLoading) return (
    <div className="p-4 sm:p-8 flex items-center gap-2 text-fg-muted">
      <Loader2 className="animate-spin" size={16} /> {t('session.loading')}
    </div>
  );
  if (error) return <div className="p-4 sm:p-8 text-bad text-sm">{t('session.error_prefix', { message: (error as Error).message })}</div>;
  if (!session) return <div className="p-4 sm:p-8">{t('session.not_found')}</div>;

  const extras = session as unknown as SessionWithRelations;
  const client = extras.client;

  const totalExercises = session.groups.reduce((sum, group) =>
    sum + group.exercises.length + group.pairings.reduce((s, p) => s + p.exercises.length, 0), 0);
  const isEmptySession = session.groups.length === 0;

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto">
      <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('session.back')}
      </button>

      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="badge bg-accent/10 text-link capitalize">{session.type}</span>
            <StatusBadge
              session={session}
              isPending={updateSession.isPending}
              onUpdate={status => updateSession.mutate({
                id: session.id,
                input: { date: session.date, session_number: session.sessionNumber, status },
              })}
            />
            {session.variant && <span className="badge bg-warn-bg text-warn">{t('session.detail_variants')}</span>}
          </div>
          <h1 className="text-2xl font-display">
            S{String(session.sessionNumber).padStart(2, '0')}
            {client && ` — ${client.name}`}
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            {formatDateIt(session.date)} · {session.durationMin}min
            {session.location && (
              <> · {session.location === 'altro' && session.locationCustom
                ? session.locationCustom
                : t(`session.location_${session.location}`, session.location)}</>
            )}
            {session.rounds > 1 && (
              <> · <span className="badge bg-surface-2 text-link">{t('session.session_rounds_badge', { rounds: session.rounds })}</span></>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/sessions/${session.slug}/edit`} replace className="btn-ghost" title={t('session.edit_session')}>
            <Pencil size={16} />
          </Link>
        </div>
      </div>

      {isEmptySession && (
        <section className="card overflow-hidden mb-4">
          <div className="p-6 sm:p-8 bg-surface bg-[radial-gradient(circle_at_top_left,rgb(var(--td-accent)/0.18),transparent_38%)]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-[20px] bg-accent/10 text-2xl shadow-soft">
                  ✨
                </div>
                <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-[-0.04em] text-fg">
                  {t('session.detail_empty_title')}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-fg-muted max-w-xl">
                  {t('session.detail_empty_body')}
                </p>
              </div>

              <div className="surface-muted w-full max-w-md p-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{t('session.detail_next_steps')}</div>
                <ul className="mt-3 space-y-2 text-sm text-fg">
                  <li>{t('session.detail_empty_step_1')}</li>
                  <li>{t('session.detail_empty_step_2')}</li>
                  <li>{t('session.detail_empty_step_3')}</li>
                </ul>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link to={`/sessions/${session.slug}/edit`} replace className="btn-primary">
                    <Pencil size={16} /> {t('session.detail_build_btn')}
                  </Link>
                  <Link to={client ? `/clients/${client.slug}` : '/dashboard'} className="btn-outline">
                    {t('session.detail_back_to_client')}
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[22px] border border-accent/40 bg-surface/90 p-4 min-h-[112px] flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-xl shadow-soft">🧩</div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{t('session.stat_groups')}</div>
                  <div className="mt-1 text-3xl font-bold leading-none text-fg">{session.groups.length}</div>
                </div>
              </div>
              <div className="rounded-[22px] border border-accent/40 bg-surface/90 p-4 min-h-[112px] flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-xl shadow-soft">🏋️</div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{t('session.stat_exercises')}</div>
                  <div className="mt-1 text-3xl font-bold leading-none text-fg">{totalExercises}</div>
                </div>
              </div>
              <div className="rounded-[22px] border border-accent/40 bg-surface/90 p-4 min-h-[112px] flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-xl shadow-soft">📌</div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{t('session.stat_status')}</div>
                  <div className="mt-1 text-lg font-semibold leading-tight text-fg wrap-break-word">
                    {SESSION_STATUS_BADGE[session.status] ? t(`session.${SESSION_STATUS_BADGE[session.status].statusKey}`) : session.status}
                  </div>
                </div>
              </div>
              <div className="rounded-[22px] border border-accent/40 bg-surface/90 p-4 min-h-[112px] flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-xl shadow-soft">⏱️</div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">{t('session.stat_duration')}</div>
                  <div className="mt-1 text-lg font-semibold leading-tight text-fg wrap-break-word">
                    {session.durationMin ? `${session.durationMin} min` : t('session.da_definire')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Warmup */}
      {session.warmupNotes && (
        <section className="card p-5 mb-4">
          <h3 className="font-semibold mb-2">{t('session.warmup_title')}</h3>
          <p className="text-sm text-fg">{session.warmupNotes}</p>
        </section>
      )}

      {/* Groups */}
      {session.groups.length > 0 && (
        <div className="space-y-4 mb-4">
          {session.groups.map((g, gi) => {
            return (
            <section key={g.id} className="card overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3 bg-surface-2 border-b border-line">
                <span className="font-semibold text-sm">{g.label || t('session.group_label', { n: gi + 1 })}</span>
                {g.format !== 'standard' && (
                  <span className="badge bg-accent/15 text-link font-semibold">
                    {blockSummary({ format: g.format, rounds: g.rounds, intervalSec: g.intervalSec, durationSec: g.durationSec, workSec: g.workSec, restSec: g.restSec }, t)}
                  </span>
                )}
                {g.format === 'standard' && g.rounds > 1 && (
                  <span className="badge bg-accent/10 text-link">{g.rounds}× rounds</span>
                )}
                {g.format === 'standard' && g.restBetweenRoundsSec > 0 && (
                  <span className="text-xs text-fg-muted">{t('session.detail_recovery', { n: g.restBetweenRoundsSec })}</span>
                )}
                {g.notes && (
                  <span className="text-xs text-fg-muted italic ml-auto">{g.notes}</span>
                )}
              </div>
              <div className="p-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-fg-muted border-b border-line">
                        <th className="pb-2 pr-2 w-6">#</th>
                        <th className="pb-2 pr-2">{t('session.col_exercise')}</th>
                        <th className="pb-2 pr-2">{t('session.col_mode')}</th>
                        <th className="pb-2 pr-2">{t('session.col_detail')}</th>
                        <th className="pb-2 pr-2">{t('session.col_status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.exercises.map((se) => {
                        const st = STATUS_MAP[se.status] ?? STATUS_MAP.ok;
                        return (
                          <tr key={se.id} className="border-b border-line last:border-b-0">
                            <td className="py-3 pr-2 text-fg-muted">{se.orderIndex + 1}</td>
                            <td className="py-3 pr-2 font-medium">
                              {se.exercise?.name ?? se.exerciseId}
                              {se.isNew && <span className="ml-2 badge bg-surface-2 text-link">{t('session.detail_badge_new')}</span>}
                            </td>
                            <td className="py-3 pr-2 text-xs text-fg-muted">{t(`session.${LOAD_TYPE_KEY[se.loadType]}`)}</td>
                            <td className="py-3 pr-2 font-mono text-xs">{loadSummary(se.loadType, se, t)}</td>
                            <td className="py-3 pr-2">
                              <span className={`badge ${st.color}`}>{st.icon} {t(`session.${st.statusKey}`)}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pairings */}
                {g.pairings.length > 0 && g.pairings.map((p) => (
                  <div key={p.id} className="mt-4 border border-line rounded-lg overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-2 border-b border-line">
                      <span className="text-xs font-semibold text-link capitalize">{p.pairingType}</span>
                      {p.restSec > 0 && <span className="text-xs text-fg-muted">· {t('session.detail_pairing_rest', { n: p.restSec })}</span>}
                    </div>
                    <table className="w-full text-sm">
                      <tbody>
                        {p.exercises.map((se) => {
                          const st = STATUS_MAP[se.status] ?? STATUS_MAP.ok;
                          return (
                            <tr key={se.id} className="border-b border-line last:border-b-0">
                              <td className="py-2 px-3 pr-2 text-fg-muted w-6">{se.orderIndex + 1}</td>
                              <td className="py-2 pr-2 font-medium">
                                {se.exercise?.name ?? se.exerciseId}
                                {se.isNew && <span className="ml-2 badge bg-surface-2 text-link">{t('session.detail_badge_new')}</span>}
                              </td>
                              <td className="py-2 pr-2 font-mono text-xs">{loadSummary(se.loadType, se, t)}</td>
                              <td className="py-2 pr-2">
                                <span className={`badge ${st.color}`}>{st.icon} {t(`session.${st.statusKey}`)}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Feedback per esercizio */}
                {[...g.exercises, ...g.pairings.flatMap((p) => p.exercises)].some((e) => e.feedbackText) && (
                  <div className="mt-4 space-y-2">
                    {[...g.exercises, ...g.pairings.flatMap((p) => p.exercises)].filter((e) => e.feedbackText).map((se) => {
                      const st = STATUS_MAP[se.status] ?? STATUS_MAP.ok;
                      return (
                        <div key={se.id} className="border-l-4 border-line pl-4">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-medium text-sm">{se.exercise?.name ?? se.exerciseId}</span>
                            <span className={`badge ${st.color}`}>{st.icon}</span>
                          </div>
                          {se.feedbackText && <p className="text-sm text-fg">{se.feedbackText}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
            );
          })}
        </div>
      )}

      {session.generalNotes && (
        <section className="card p-5 mb-4">
          <h3 className="font-semibold mb-2">{t('session.general_notes_title')}</h3>
          <p className="text-sm text-fg whitespace-pre-line">{session.generalNotes}</p>
        </section>
      )}

      {session.nextSessionFocus && (
        <section className="card p-5 bg-accent/10 border-accent/40">
          <h3 className="font-semibold mb-2 text-link">{t('session.next_session_title')}</h3>
          <p className="text-sm text-link whitespace-pre-line">{session.nextSessionFocus}</p>
        </section>
      )}
    </div>
  );
}

