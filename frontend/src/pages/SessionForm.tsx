import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Loader2, Sparkles, ChevronDown, ChevronUp, History, ChevronRight } from 'lucide-react';
import InfoTooltip from '../components/InfoTooltip';
import { useClient, useClients, useNoteMaxLength } from '../api/queries';
import { useCreateSession, type SessionGroupInput, type SessionGroupExerciseInput, type SessionPairingInput } from '../api/mutations';
import { apiFetch } from '../api/client';
import { mapSession } from '../api/mappers';
import { secToMmSs, mmSsToSec } from '../lib/time';
import { fmtClock, parseClock } from '../lib/pace';
import ExerciseRowEditor, { makeExerciseRow, type ExerciseRow as ExRow } from '../components/ExerciseRowEditor';
import BlockFormatEditor, { STANDARD_BLOCK, blockFieldsFrom, blockPayload } from '../components/BlockFormatEditor';
import type { BlockFormat } from '../lib/blockFormat';
import type { ExerciseStatus, SessionStatus, PairingType } from '../types';

const PAIRING_TYPE_OPTIONS: { value: PairingType; labelKey: string }[] = [
  { value: 'superset', labelKey: 'group_type_superset' },
  { value: 'triset', labelKey: 'group_type_triset' },
  { value: 'complex', labelKey: 'group_type_complex' },
];

interface LocalPairing {
  id: string;
  pairingType: PairingType;
  restSec: number | '';
  exercises: ExRow[];
}

interface Group {
  id: string;
  rounds: number;
  restBetweenRoundsSec: number | '';
  format: BlockFormat;
  intervalSec: number | null;
  durationSec: number | null;
  workSec: number | null;
  restSec: number | null;
  label: string;
  notes: string;
  exercises: ExRow[];
  pairings: LocalPairing[];
  collapsed: boolean;
}

const uid = () => Math.random().toString(36).slice(2, 9);
const makeRow = () => makeExerciseRow();
const makePairing = (): LocalPairing => ({ id: uid(), pairingType: 'superset', restSec: 60, exercises: [] });

function makeGroup(): Group {
  return { id: uid(), rounds: 1, restBetweenRoundsSec: 60, ...STANDARD_BLOCK, label: '', notes: '', exercises: [], pairings: [], collapsed: false };
}

type Origin = 'choose' | 'blank' | 'last' | 'pick';

// ── Client picker (shown when no clientSlug in URL) ───────────────────────

function ClientPicker() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { data: clients = [], isLoading } = useClients();
  const [selected, setSelected] = useState('');

  function confirm() {
    if (!selected) return;
    nav(`/sessions/new?clientSlug=${selected}`, { replace: true });
  }

  return (
    <div className="p-4 sm:p-8 max-w-md mx-auto space-y-6">
      <div>
        <Link to="/dashboard" className="btn-ghost mb-4 inline-flex">← {t('sidebar.dashboard')}</Link>
        <h1 className="text-xl sm:text-2xl font-display">{t('session.new_session')}</h1>
        <p className="text-sm text-fg-muted mt-1">{t('session.form_picker_subtitle')}</p>
      </div>
      {isLoading ? (
        <div className="text-fg-muted flex items-center gap-2"><Loader2 className="animate-spin" size={16} /> {t('common.loading')}</div>
      ) : (
        <div className="space-y-3">
          <select
            className="input w-full"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">{t('session.form_picker_select')}</option>
            {clients.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary w-full"
            disabled={!selected}
            onClick={confirm}
          >
            {t('session.form_continue')}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────

export default function SessionForm() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const clientSlug = params.get('clientSlug') ?? params.get('clientId') ?? undefined;

  const { data: client, isLoading: loadingClient, error: clientError } = useClient(clientSlug);
  const createSession = useCreateSession();
  const noteMaxLength = useNoteMaxLength();

  const existingSessions = useMemo(
    () => [...(client?.sessions ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [client],
  );
  const lastSession = existingSessions[0] ?? null;

  // Nome esercizio (minuscolo) → 1RM di riferimento: ultimo test o e1RM recente dalle serie

  const [origin, setOrigin] = useState<Origin>('choose');
  const [date, setDate] = useState(params.get('date') ?? new Date().toISOString().slice(0, 10));
  // Seduta preparata per un appuntamento (Dashboard → Da sistemare → Prepara): l'orario è già quello dell'appuntamento
  const [duration, setDuration] = useState(55);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('effettuata');
  // Omaggio fedeltà: pre-attiva la checkbox quando spetta, salvo override manuale
  // Flow/Timer: round globale della seduta (Ritmo `:R`) + luogo allenamento
  const [location, setLocation] = useState('');
  const [locationCustom, setLocationCustom] = useState('');
  const [warmup, setWarmup] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [nextFocus, setNextFocus] = useState('');
  const [groups, setGroups] = useState<Group[]>([makeGroup()]);
  const [error, setError] = useState<string | null>(null);
  const [pairSel, setPairSel] = useState<{ groupId: string; ids: string[] } | null>(null);

  const nextSessionNumber = useMemo(() => {
    if (!existingSessions.length) return 1;
    return Math.max(...existingSessions.map((s) => s.sessionNumber ?? 0)) + 1;
  }, [existingSessions]);

  // ── Group helpers ──────────────────────────────────────────────────────

  const addGroup = () => setGroups((gs) => [...gs, makeGroup()]);
  const removeGroup = (gid: string) => setGroups((gs) => gs.filter((g) => g.id !== gid));
  const toggleCollapse = (gid: string) =>
    setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, collapsed: !g.collapsed } : g));
  const updateGroup = (gid: string, patch: Partial<Group>) =>
    setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, ...patch } : g));

  // ── Exercise helpers ────────────────────────────────────────────────────

  const addExercise = (gid: string) =>
    setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, exercises: [...g.exercises, makeRow()] } : g));
  const removeExercise = (gid: string, eid: string) =>
    setGroups((gs) => gs.map((g) => g.id === gid
      ? { ...g, exercises: g.exercises.filter((e) => e.id !== eid) }
      : g));
  const updateExercise = (gid: string, eid: string, patch: Partial<ExRow>) =>
    setGroups((gs) => gs.map((g) => g.id === gid
      ? { ...g, exercises: g.exercises.map((e) => e.id === eid ? { ...e, ...patch } : e) }
      : g));
  const togglePairSelect = (gid: string, eid: string) => {
    setPairSel((s) => {
      if (!s || s.groupId !== gid) return { groupId: gid, ids: [eid] };
      if (s.ids.includes(eid)) {
        const next = s.ids.filter((id) => id !== eid);
        return next.length === 0 ? null : { ...s, ids: next };
      }
      if (s.ids.length >= 3) return s; // cap a 3
      return { ...s, ids: [...s.ids, eid] };
    });
  };
  const confirmPairing = (gid: string, type: PairingType) => {
    if (!pairSel || pairSel.groupId !== gid || pairSel.ids.length < 2) return;
    const selIds = pairSel.ids;
    setGroups((gs) => gs.map((g) => {
      if (g.id !== gid) return g;
      const selExercises = g.exercises.filter((e) => selIds.includes(e.id));
      const remaining = g.exercises.filter((e) => !selIds.includes(e.id));
      return { ...g, exercises: remaining, pairings: [...g.pairings, { id: uid(), pairingType: type, restSec: 60, exercises: selExercises }] };
    }));
    setPairSel(null);
  };
  const ungroupPairing = (gid: string, pid: string) => {
    setGroups((gs) => gs.map((g) => {
      if (g.id !== gid) return g;
      const pairing = g.pairings.find((p) => p.id === pid);
      if (!pairing) return g;
      return { ...g, exercises: [...g.exercises, ...pairing.exercises], pairings: g.pairings.filter((p) => p.id !== pid) };
    }));
  };

  const addPairing = (gid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: [...g.pairings, makePairing()] } : g));
  const removePairing = (gid: string, pid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.filter((p) => p.id !== pid) } : g));
  const updatePairing = (gid: string, pid: string, patch: Partial<LocalPairing>) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, ...patch } : p) } : g));
  const addExerciseToPairing = (gid: string, pid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: [...p.exercises, makeRow()] } : p) } : g));
  const removeExerciseFromPairing = (gid: string, pid: string, eid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: p.exercises.filter((e) => e.id !== eid) } : p) } : g));
  const updateExerciseInPairing = (gid: string, pid: string, eid: string, patch: Partial<ExRow>) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: p.exercises.map((e) => e.id === eid ? { ...e, ...patch } : e) } : p) } : g));

  // ── Build payload ──────────────────────────────────────────────────────

  const buildExerciseInput = (r: ExRow, ei: number): SessionGroupExerciseInput => {
    const base: SessionGroupExerciseInput = {
      exercise_id: r.exerciseId,
      order_index: ei,
      load_type: r.loadType,
      weight_kg: r.weightKg !== '' ? Number(r.weightKg) : undefined,
      load_text: r.loadText || undefined,
      status: r.status,
      is_new: r.isNew,
      feedback_text: r.feedback || undefined,
      rpe_target: r.rpeTarget !== '' ? Number(r.rpeTarget) : undefined,
      rpe_actual: r.rpeActual !== '' ? Number(r.rpeActual) : undefined,
    };
    if (r.loadType === 'duration') {
      base.duration_sec = mmSsToSec(r.durationMmSs) ?? undefined;
    } else if (r.loadType === 'interval') {
      base.work_sec = mmSsToSec(r.workMmSs) ?? undefined;
      base.rest_sec = mmSsToSec(r.restMmSs) ?? undefined;
      if (r.intensityPct !== '') base.intensity_pct = Number(r.intensityPct);
    } else if (r.loadType === 'load') {
      base.sets = r.sets !== '' ? Number(r.sets) : undefined;
      base.reps = r.reps !== '' ? Number(r.reps) : undefined;
    } else if (r.loadType === 'distance') {
      base.sets = r.sets !== '' ? Number(r.sets) : undefined;
      base.distance_m = r.distanceM !== '' ? Number(r.distanceM) : undefined;
      base.duration_sec = parseClock(r.distTimeMmSs) ?? undefined;
      base.pace_sec_km = parseClock(r.distPaceMmSs) ?? undefined;
      base.rest_sec = parseClock(r.distRestMmSs) ?? undefined;
    } else if (r.loadType === '1rm_percent') {
      base.sets = r.sets !== '' ? Number(r.sets) : undefined;
      base.reps = r.reps !== '' ? Number(r.reps) : undefined;
      base.load_percent = r.loadPercent !== '' ? Number(r.loadPercent) : undefined;
    } else if (r.loadType === 'laps') {
      base.laps = r.laps !== '' ? Number(r.laps) : undefined;
    }
    return base;
  };

  const buildPayload = (): SessionGroupInput[] =>
    groups.filter((g) => g.exercises.length > 0 || g.pairings.some((p) => p.exercises.length > 0)).map((g, gi) => ({
      order_index: gi,
      rounds: g.rounds,
      rest_between_rounds_sec: g.restBetweenRoundsSec !== '' ? Number(g.restBetweenRoundsSec) : 0,
      ...blockPayload(g),
      label: g.label || undefined,
      notes: g.notes || undefined,
      exercises: g.exercises.map(buildExerciseInput),
      pairings: g.pairings.filter((p) => p.exercises.length > 0).map((p, pi): SessionPairingInput => ({
        pairing_type: p.pairingType,
        order_index: pi,
        rest_sec: p.restSec !== '' ? Number(p.restSec) : 60,
        exercises: p.exercises.map(buildExerciseInput),
      })),
    }));

  // ── Save ────────────────────────────────────────────────────────────────

  const save = async () => {
    if (!client) return;
    setError(null);
    // Gruppi ed esercizi sono opzionali (seduta può contenere solo note/mobility).
    // Se però un gruppo esiste e contiene esercizi, questi devono essere selezionati.
    for (const g of groups) {
      if (g.exercises.some((r) => !r.exerciseId)) { setError(t('session.err_exercises_required')); return; }
      for (const p of g.pairings) {
        if (p.exercises.some((r) => !r.exerciseId)) { setError(t('session.err_exercises_required')); return; }
      }
    }

    try {
      await createSession.mutateAsync({
        client_slug: client.slug,
        date,
        session_number: nextSessionNumber,
        type: 'allenamento',
        status: sessionStatus,
        duration_min: duration,
        location: location || null,
        location_custom: location === 'altro' ? (locationCustom || null) : null,
        warmup_notes: warmup || undefined,
        general_notes: generalNotes || undefined,
        next_session_focus: nextFocus || undefined,
        groups: buildPayload(),
      });

      nav(`/clients/${client.slug}`);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // ── Copy from last session ──────────────────────────────────────────────

  type SourceSession = typeof existingSessions[0];

  const copySessionToForm = (source: SourceSession) => {
    const copyExRow = (e: SourceSession['groups'][0]['exercises'][0]) => makeExerciseRow({
      exerciseId: e.exerciseId,
      exerciseName: e.exercise?.name ?? '',
      loadType: e.loadType,
      durationMmSs: secToMmSs(e.durationSec),
      workMmSs: secToMmSs(e.workSec),
      restMmSs: secToMmSs(e.restSec),
      sets: e.sets ?? '',
      reps: e.reps ?? '',
      laps: e.laps ?? '',
        distanceM: e.distanceM ?? '',
        distTimeMmSs: e.loadType === 'distance' ? fmtClock(e.durationSec) : '',
        distPaceMmSs: fmtClock(e.paceSecKm),
        distRestMmSs: e.loadType === 'distance' ? fmtClock(e.restSec) : '',
      // Carichi specifici del cliente: azzerati quando si copia da un altro cliente
      intensityPct: e.intensityPct ?? '',
      loadPercent: e.loadPercent ?? '',
      weightKg: e.weightKg ?? '',
      loadText: e.loadText ?? '',
      status: 'ok' as ExerciseStatus,
      isNew: false,
    });
    if (source.groups?.length) {
      setGroups(source.groups.map((g) => ({
        id: uid(),
        rounds: g.rounds,
        restBetweenRoundsSec: g.restBetweenRoundsSec,
        ...blockFieldsFrom(g),
        label: g.label ?? '',
        notes: g.notes ?? '',
        collapsed: false,
        exercises: g.exercises.map(copyExRow),
        pairings: g.pairings.map((p) => ({
          id: uid(),
          pairingType: p.pairingType,
          restSec: p.restSec,
          exercises: p.exercises.map(copyExRow),
        })),
      })));
    }
    if (source.nextSessionFocus) setWarmup(source.nextSessionFocus);
    setOrigin('blank');
  };

  // Fase 35.1 — il payload cliente è slim (sessions senza groups): per copiare
  // una seduta serve il dettaglio completo, scaricato on-demand per id.
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const copyFromSessionId = async (sessionId: string) => {
    setCopyingId(sessionId);
    try {
      const raw = await apiFetch<Record<string, unknown>>(`/api/sessions/${sessionId}`);
      copySessionToForm(mapSession(raw));
    } finally {
      setCopyingId(null);
    }
  };

  const handlePickOrigin = (picked: Origin) => {
    setOrigin(picked);
    if (picked === 'blank') {
      setGroups([makeGroup()]);
    } else if (picked === 'last' && lastSession) {
      void copyFromSessionId(lastSession.id);
    }
  };

  // ── Guards ─────────────────────────────────────────────────────────────

  if (!clientSlug) return <ClientPicker />;
  if (loadingClient) return <div className="p-4 sm:p-8 text-fg-muted"><Loader2 className="animate-spin inline mr-2" size={16} />{t('common.loading')}</div>;
  if (clientError || !client) return (
    <div className="p-4 sm:p-8">
      <p className="text-bad">{t('session.form_client_not_found')}</p>
      <Link to="/clients" className="btn-ghost mt-4">{t('session.form_back_to_clients')}</Link>
    </div>
  );

  // ── Step 1b: session picker ───────────────────────────────────────────

  if (origin === 'pick') {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <button onClick={() => setOrigin('choose')} className="btn-ghost mb-6 -ml-2">
          <ArrowLeft size={16} /> {t('session.back')}
        </button>
        <h1 className="text-xl sm:text-2xl font-display mb-1">{t('session.form_pick_title')}</h1>
        <p className="text-sm text-fg-muted mb-6">
          {t('session.form_client_label')} <strong>{client.name}</strong> — {t('session.form_pick_hint')}
        </p>
        <div className="space-y-2">
          {existingSessions.map((s) => {
            const totalEx = s.exercisesCount ?? 0;
            return (
              <button
                key={s.id}
                type="button"
                disabled={copyingId !== null}
                onClick={() => void copyFromSessionId(s.id)}
                className="w-full flex items-start gap-3 p-4 rounded-xl border border-line hover:border-accent/40 hover:bg-accent/10 text-left transition"
              >
                <div className="shrink-0 pt-0.5">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-surface-2 text-fg-muted text-xs font-bold">
                    S{String(s.sessionNumber).padStart(2, '0')}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm">{s.date}</span>
                    <span className="text-xs text-fg-muted">{t('session.import_exercises_count', { n: totalEx })}</span>
                  </div>
                  {s.nextSessionFocus && (
                    <p className="text-xs text-link mt-1 italic truncate">{t('session.form_focus_preview', { focus: s.nextSessionFocus })}</p>
                  )}
                </div>
                <ChevronRight size={16} className="text-fg-muted/60 self-center shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Step 1: choose origin ─────────────────────────────────────────────

  if (origin === 'choose') {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <button onClick={() => nav(-1)} className="btn-ghost mb-6 -ml-2">
          <ArrowLeft size={16} /> {t('session.back')}
        </button>
        <h1 className="text-xl sm:text-2xl font-display mb-1">{t('session.new_session')}</h1>
        <p className="text-sm text-fg-muted mb-8">
          {t('session.form_client_label')} <strong>{client.name}</strong> · {t('session.form_session_number', { n: nextSessionNumber })}
        </p>

        <div className="space-y-3">
          {existingSessions.length > 0 && (
            <button
              type="button"
              onClick={() => handlePickOrigin('pick')}
              className="w-full flex items-start gap-4 p-5 rounded-xl border-2 border-line hover:border-accent/40 hover:bg-accent/10 text-left transition"
            >
              <div className="p-2 bg-surface-2 rounded-lg shrink-0">
                <History size={22} className="text-link" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{t('session.form_choose_copy_title')}</div>
                <div className="text-sm text-fg-muted mt-0.5">
                  {t('session.form_choose_copy_desc', { n: existingSessions.length })}
                </div>
              </div>
              <ChevronRight size={18} className="text-fg-muted self-center shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePickOrigin('blank')}
            className="w-full flex items-start gap-4 p-5 rounded-xl border-2 border-line hover:border-line hover:bg-surface-2 text-left transition"
          >
            <div className="p-2 bg-surface-2 rounded-lg shrink-0">
              <Sparkles size={22} className="text-fg-muted" />
            </div>
            <div>
              <div className="font-semibold">{t('session.form_choose_blank_title')}</div>
              <div className="text-sm text-fg-muted">{t('session.form_choose_blank_desc')}</div>
            </div>
          </button>

        </div>
      </div>
    );
  }

  // ── Step 2: form ──────────────────────────────────────────────────────

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto">
      <button onClick={() => setOrigin('choose')} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('session.form_change_origin')}
      </button>

      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl sm:text-2xl font-display">{t('session.new_session')}</h1>
      </div>
      <p className="text-sm text-fg-muted mb-6">
        {t('session.form_client_label')} <strong>{client.name}</strong> · {t('session.form_session_number', { n: nextSessionNumber })}
      </p>

      {/* Meta */}
      <div className="card p-5 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="label">{t('session.form_date')}</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('session.form_status')}</label>
            <select className="input" value={sessionStatus} onChange={(e) => setSessionStatus(e.target.value as SessionStatus)}>
              <option value="effettuata">{t('session.status_effettuata')}</option>
              <option value="da_effettuare">{t('session.status_da_effettuare')}</option>
              <option value="bozza">{t('session.status_bozza')}</option>
            </select>
          </div>
          <div>
            <label className="label">{t('session.form_duration')}</label>
            <input type="number" className="input" value={duration} onChange={(e) => setDuration(parseInt(e.target.value || '0', 10))} />
          </div>
          <div>
            <label className="label">{t('session.form_location')}</label>
            <select className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="">{t('session.form_location_none')}</option>
              <option value="palestra">{t('session.location_palestra')}</option>
              <option value="studio">{t('session.location_studio')}</option>
              <option value="parco">{t('session.location_parco')}</option>
              <option value="casa">{t('session.location_casa')}</option>
              <option value="altro">{t('session.location_altro')}</option>
            </select>
          </div>
          {location === 'altro' && (
            <div>
              <label className="label">{t('session.form_location_custom')}</label>
              <input className="input" value={locationCustom} onChange={(e) => setLocationCustom(e.target.value)} />
            </div>
          )}
        </div>
      </div>

      {/* Warmup */}
      <div className="card p-5 mb-6">
        <label className="label">{t('session.form_warmup_label')}</label>
        <textarea
          className="input min-h-[70px]"
          placeholder={t('session.form_warmup_placeholder')}
          value={warmup}
          onChange={(e) => setWarmup(e.target.value)}
          maxLength={noteMaxLength}
        />
      </div>

      {/* Groups */}
      <div className="mb-6 space-y-4">
        {groups.map((g, gi) => {
          return (
          <div key={g.id} className="card overflow-hidden">
            {/* Group header */}
            <div className="flex items-center gap-3 px-5 py-3 bg-surface-2 border-b border-line flex-wrap">
              <span className="font-semibold text-sm text-fg-muted">
                {g.label || t('session.group_label', { n: gi + 1 })}
              </span>
              <div className="flex items-center gap-2 ml-auto">
                {g.format === 'standard' && (<>
                <label className="text-xs text-fg-muted flex items-center gap-1">
                  {t('session.form_rounds')}
                  <InfoTooltip text={t('session.form_rounds_tooltip')} />
                </label>
                <input
                  type="number" min={1} className="input w-16 text-sm py-1"
                  value={g.rounds}
                  onChange={(e) => updateGroup(g.id, { rounds: parseInt(e.target.value || '1', 10) })}
                />
                <label className="text-xs text-fg-muted flex items-center gap-1">
                  {t('session.form_rest_round_full')}
                  <InfoTooltip text={t('session.form_rest_round_tooltip')} />
                </label>
                <input
                  type="number" min={0} className="input w-20 text-sm py-1"
                  value={g.restBetweenRoundsSec}
                  onChange={(e) => updateGroup(g.id, { restBetweenRoundsSec: e.target.value ? parseInt(e.target.value, 10) : '' })}
                />
                </>)}
                <button
                  type="button"
                  onClick={() => toggleCollapse(g.id)}
                  className="btn-ghost py-1 px-2 text-fg-muted"
                  title={g.collapsed ? t('session.form_expand') : t('session.form_collapse')}
                >
                  {g.collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                </button>
                {groups.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeGroup(g.id)}
                    className="text-fg-muted hover:text-bad p-1"
                    title={t('session.form_remove_group')}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {!g.collapsed && (
              <div className="p-4">
                {/* Group settings — compact inline */}
                <div className="flex flex-wrap items-center gap-2 mb-3 pb-3 border-b border-line">
                  <input
                    className="input py-1.5 text-sm flex-1 min-w-[150px]"
                    placeholder={t('session.row_label_placeholder')}
                    value={g.label}
                    onChange={(e) => updateGroup(g.id, { label: e.target.value })}
                    maxLength={100}
                  />
                  <input
                    className="input py-1.5 text-sm flex-1 min-w-[150px]"
                    placeholder={t('session.row_notes_placeholder')}
                    value={g.notes}
                    onChange={(e) => updateGroup(g.id, { notes: e.target.value })}
                    maxLength={noteMaxLength}
                  />
                </div>

                <BlockFormatEditor value={g} onChange={(patch) => updateGroup(g.id, patch)} />

                {/* Esercizi standalone */}
                {g.exercises.length > 0 && (
                  <div className="space-y-2 mb-2">
                    {g.exercises.map((r, ei) => (
                      <ExerciseRowEditor
                        key={r.id}
                        row={r}
                        index={ei}
                        onChange={(patch) => updateExercise(g.id, r.id, patch)}
                        onRemove={() => removeExercise(g.id, r.id)}
                        onIndexClick={() => togglePairSelect(g.id, r.id)}
                        selected={pairSel?.groupId === g.id && pairSel.ids.includes(r.id)}
                      />
                    ))}
                  </div>
                )}

                {/* Selection bar per creare superset/triset */}
                {pairSel?.groupId === g.id && (
                  <div className="flex items-center gap-2 px-3 py-2 mb-2 bg-surface-2 border border-line rounded-lg text-sm">
                    {pairSel.ids.length < 2 ? (
                      <span className="text-link flex-1">{t('session.form_pair_select')}</span>
                    ) : (
                      <>
                        <span className="text-link font-medium">{t('session.form_pair_count', { n: pairSel.ids.length })}</span>
                        {pairSel.ids.length === 2 && <button type="button" onClick={() => confirmPairing(g.id, 'superset')} className="btn-outline py-0.5 text-xs border-line text-link hover:bg-surface-2">{t('session.group_type_superset')}</button>}
                        {pairSel.ids.length === 3 && <button type="button" onClick={() => confirmPairing(g.id, 'triset')} className="btn-outline py-0.5 text-xs border-warn/30 text-warn hover:bg-warn-bg">{t('session.group_type_triset')}</button>}
                        <button type="button" onClick={() => confirmPairing(g.id, 'complex')} className="btn-outline py-0.5 text-xs border-accent/40 text-link hover:bg-accent/10">{t('session.group_type_complex')}</button>
                      </>
                    )}
                    <button type="button" onClick={() => setPairSel(null)} className="ml-auto text-xs text-fg-muted hover:text-fg-muted">{t('common.cancel')}</button>
                  </div>
                )}

                {/* Pairings (superset / triset / complex) */}
                {g.pairings.map((p) => (
                  <div key={p.id} className="mt-2 mb-3 border border-line rounded-lg overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 bg-surface-2 border-b border-line">
                      <select
                        className="input py-1 text-sm w-28"
                        value={p.pairingType}
                        onChange={(e) => updatePairing(g.id, p.id, { pairingType: e.target.value as PairingType })}
                      >
                        {PAIRING_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{t(`session.${o.labelKey}`)}</option>
                        ))}
                      </select>
                      <label className="text-xs text-fg-muted">{t('session.form_pairing_rest_label')}</label>
                      <input
                        type="number" min={0} className="input w-20 text-sm py-1"
                        value={p.restSec}
                        onChange={(e) => updatePairing(g.id, p.id, { restSec: e.target.value ? parseInt(e.target.value, 10) : '' })}
                      />
                      <button type="button" onClick={() => ungroupPairing(g.id, p.id)} title={t('session.form_ungroup_title')} className="text-fg-muted hover:text-warn p-1 ml-auto text-xs">
                          {t('session.form_ungroup')}
                        </button>
                        <button type="button" onClick={() => removePairing(g.id, p.id)} className="text-fg-muted hover:text-bad p-1">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="p-3 space-y-2">
                      {p.exercises.map((r, ei) => (
                        <ExerciseRowEditor
                          key={r.id}
                          row={r}
                          index={ei}
                          onChange={(patch) => updateExerciseInPairing(g.id, p.id, r.id, patch)}
                          onRemove={() => removeExerciseFromPairing(g.id, p.id, r.id)}
                        />
                      ))}
                      <button type="button" onClick={() => addExerciseToPairing(g.id, p.id)} className="btn-outline text-sm mt-1">
                        <Plus size={14} /> {t('session.add_exercise')}
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2 mt-2">
                  <button type="button" onClick={() => addExercise(g.id)} className="btn-outline text-sm">
                    <Plus size={14} /> {t('session.col_exercise')}
                  </button>
                  <button type="button" onClick={() => addPairing(g.id)} className="btn-outline text-sm border-line text-link hover:bg-surface-2">
                    <Plus size={14} /> Superset/Triset
                  </button>
                </div>
              </div>
            )}
          </div>
          );
        })}

        <div className="grid gap-2">
          <button type="button" onClick={addGroup} className="btn-outline w-full">
            <Plus size={14} /> {t('session.form_add_empty_group')}
          </button>
        </div>
      </div>

      {/* Note generali */}
      <div className="card p-5 mb-6">
        <label className="label">{t('session.general_notes_title')}</label>
        <textarea className="input min-h-[70px]" value={generalNotes} onChange={(e) => setGeneralNotes(e.target.value)} maxLength={noteMaxLength} />
      </div>

      {/* Prossima seduta */}
      <div className="card p-5 mb-6 bg-accent/10 border-accent/40">
        <label className="label text-link">{t('session.form_next_focus_label')}</label>
        <textarea className="input min-h-[60px]" value={nextFocus} onChange={(e) => setNextFocus(e.target.value)} maxLength={noteMaxLength} />
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-sm bg-bad-bg border border-bad/30 text-bad text-sm">{error}</div>
      )}

      <div className="sticky bottom-0 -mx-4 sm:mx-0 px-4 sm:px-0 py-3 sm:py-0 bg-surface/95 sm:bg-transparent backdrop-blur-sm sm:backdrop-blur-none border-t sm:border-t-0 border-line flex flex-col-reverse sm:flex-row sm:justify-between gap-2 sm:gap-0">
        <Link to={`/clients/${client.slug}`} className="btn-ghost justify-center">{t('common.cancel')}</Link>
        <div className="flex gap-2">
          <button type="button" onClick={() => save()} className="btn-primary flex-1 sm:flex-none justify-center" disabled={createSession.isPending}>
            {createSession.isPending ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
