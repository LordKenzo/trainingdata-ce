import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronUp, Loader2, Plus, Trash2 } from 'lucide-react';
import { useSession, useNoteMaxLength } from '../api/queries';
import { useUpdateSession, useDeleteSession, type SessionGroupInput, type SessionGroupExerciseInput, type SessionPairingInput } from '../api/mutations';
import type { ExerciseStatus, SessionStatus, PairingType } from '../types';
import InfoTooltip from '../components/InfoTooltip';
import { fmtClock, parseClock } from '../lib/pace';
import ExerciseRowEditor, { makeExerciseRow, type ExerciseRow as ExRow } from '../components/ExerciseRowEditor';
import BlockFormatEditor, { STANDARD_BLOCK, blockFieldsFrom, blockPayload } from '../components/BlockFormatEditor';
import type { BlockFormat } from '../lib/blockFormat';
import { secToMmSs, mmSsToSec } from '../lib/time';
import { useConfirm } from '../hooks/useConfirm';

const STATUS_OPTIONS: { value: SessionStatus; labelKey: string }[] = [
  { value: 'effettuata', labelKey: 'status_effettuata' },
  { value: 'da_effettuare', labelKey: 'status_da_effettuare' },
  { value: 'bozza', labelKey: 'status_bozza' },
  { value: 'cancellata', labelKey: 'status_cancellata' },
];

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
const makePairing = (): LocalPairing => ({ id: uid(), pairingType: 'superset', restSec: 60, exercises: [] });
const makeGroup = (): Group => ({ id: uid(), rounds: 1, restBetweenRoundsSec: 60, ...STANDARD_BLOCK, label: '', notes: '', exercises: [], pairings: [], collapsed: false });

export default function SessionEditForm() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const nav = useNavigate();
  const { data: session, isLoading, error } = useSession(slug);
  const updateSession = useUpdateSession();
  const deleteSession = useDeleteSession();
  const noteMaxLength = useNoteMaxLength();
  const confirm = useConfirm();

  const [date, setDate] = useState('');
  const [status, setStatus] = useState<SessionStatus>('effettuata');
  const [duration, setDuration] = useState<number | ''>('');
  const [sessionRounds, setSessionRounds] = useState(1);
  const [sessionRestBetweenRoundsSec, setSessionRestBetweenRoundsSec] = useState<number | null>(null);
  const [location, setLocation] = useState('');
  const [locationCustom, setLocationCustom] = useState('');
  const [warmup, setWarmup] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [nextFocus, setNextFocus] = useState('');
  const [groups, setGroups] = useState<Group[]>([makeGroup()]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pairSel, setPairSel] = useState<{ groupId: string; ids: string[] } | null>(null);
  // Check-in benessere

  useEffect(() => {
    if (!session) return;
    setDate(session.date);
    setStatus(session.status);
    setDuration(session.durationMin ?? '');
    setSessionRounds(session.rounds ?? 1);
    setSessionRestBetweenRoundsSec(session.restBetweenRoundsSec ?? null);
    setLocation(session.location ?? '');
    setLocationCustom(session.locationCustom ?? '');
    setWarmup(session.warmupNotes ?? '');
    setGeneralNotes(session.generalNotes ?? '');
    setNextFocus(session.nextSessionFocus ?? '');
    const mapExRow = (e: { exerciseId: string; exercise?: { name?: string }; loadType: ExRow['loadType']; durationSec?: number; workSec?: number; restSec?: number; sets?: number; reps?: number; laps?: number; distanceM?: number; paceSecKm?: number; intensityPct?: number; loadPercent?: number; weightKg?: number; loadText?: string; status: ExerciseStatus; isNew: boolean; feedbackText?: string; rpeTarget?: number; rpeActual?: number }) =>
      makeExerciseRow({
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
        intensityPct: e.intensityPct ?? '',
        loadPercent: e.loadPercent ?? '',
        weightKg: e.weightKg ?? '',
        loadText: e.loadText ?? '',
        status: e.status,
        isNew: e.isNew,
        feedback: e.feedbackText ?? '',
        rpeTarget: e.rpeTarget ?? '',
        rpeActual: e.rpeActual ?? '',
      });
    if (session.groups.length > 0) {
      setGroups(session.groups.map((g) => ({
        id: uid(),
        rounds: g.rounds,
        restBetweenRoundsSec: g.restBetweenRoundsSec,
        ...blockFieldsFrom(g),
        label: g.label ?? '',
        notes: g.notes ?? '',
        collapsed: false,
        exercises: g.exercises.map(mapExRow),
        pairings: g.pairings.map((p) => ({
          id: uid(),
          pairingType: p.pairingType,
          restSec: p.restSec,
          exercises: p.exercises.map(mapExRow),
        })),
      })));
    }
  }, [session]);

  // ── Group helpers ──────────────────────────────────────────────────────

  const addGroup = () => setGroups((gs) => [...gs, makeGroup()]);
  const removeGroup = (gid: string) => setGroups((gs) => gs.filter((g) => g.id !== gid));
  const toggleCollapse = (gid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, collapsed: !g.collapsed } : g));
  const updateGroup = (gid: string, patch: Partial<Group>) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, ...patch } : g));
  const addExercise = (gid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, exercises: [...g.exercises, makeExerciseRow()] } : g));
  const removeExercise = (gid: string, eid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, exercises: g.exercises.filter((e) => e.id !== eid) } : g));
  const updateExercise = (gid: string, eid: string, patch: Partial<ExRow>) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, exercises: g.exercises.map((e) => e.id === eid ? { ...e, ...patch } : e) } : g));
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
  const addExerciseToPairing = (gid: string, pid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: [...p.exercises, makeExerciseRow()] } : p) } : g));
  const removeExerciseFromPairing = (gid: string, pid: string, eid: string) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: p.exercises.filter((e) => e.id !== eid) } : p) } : g));
  const updateExerciseInPairing = (gid: string, pid: string, eid: string, patch: Partial<ExRow>) => setGroups((gs) => gs.map((g) => g.id === gid ? { ...g, pairings: g.pairings.map((p) => p.id === pid ? { ...p, exercises: p.exercises.map((e) => e.id === eid ? { ...e, ...patch } : e) } : p) } : g));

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
    if (r.loadType === 'duration') base.duration_sec = mmSsToSec(r.durationMmSs) ?? undefined;
    else if (r.loadType === 'interval') {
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

  const buildGroupsPayload = (): SessionGroupInput[] =>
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

  const handleSave = async () => {
    setFormError(null);
    if (!session) return;
    for (const g of groups) {
      if (g.exercises.some((r) => !r.exerciseId)) { setFormError(t('session.err_exercises_required')); return; }
      for (const p of g.pairings) {
        if (p.exercises.some((r) => !r.exerciseId)) { setFormError(t('session.err_exercises_required')); return; }
      }
    }
    try {
      await updateSession.mutateAsync({
        id: session.id,
        input: {
          date,
          status,
          duration_min: duration !== '' ? Number(duration) : undefined,
          rounds: sessionRounds,
          rest_between_rounds_sec: sessionRestBetweenRoundsSec,
          location: location || null,
          location_custom: location === 'altro' ? (locationCustom || null) : null,
          warmup_notes: warmup || undefined,
          general_notes: generalNotes || undefined,
          next_session_focus: nextFocus || undefined,
          groups: buildGroupsPayload(),
        },
      });
      nav(`/sessions/${session.slug}`, { replace: true });
    } catch (e) {
      setFormError((e as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!session) return;
    try {
      const result = await deleteSession.mutateAsync({ id: session.id });
      if ('needsConfirm' in result) {
        const r = result as import('../api/mutations').DeleteConflictResponse;
        if (r.needsConfirm === 'session_done') {
          const ok = await confirm({ title: t('session.confirm_cancel_done_title'), message: t('session.confirm_cancel_done_msg'), danger: true });
          if (!ok) return;
          await deleteSession.mutateAsync({ id: session.id, force: true });
        } else {
          const ok = await confirm({ title: t('session.confirm_delete_planned_title'), message: t('session.confirm_delete_planned_msg'), danger: true });
          if (!ok) return;
          await deleteSession.mutateAsync({ id: session.id, force: true });
        }
        nav(`/clients/${session.clientSlug}`, { replace: true });
        return;
      }
      nav(`/clients/${session.clientSlug}`, { replace: true });
    } catch (e) {
      setFormError((e as Error).message);
    }
  };

  if (isLoading) return (
    <div className="p-4 sm:p-8 flex items-center gap-2 text-fg-muted">
      <Loader2 className="animate-spin" size={16} /> {t('session.loading')}
    </div>
  );
  if (error || !session) return <div className="p-4 sm:p-8 text-bad text-sm">{t('session.not_found')}</div>;

  const isPending = updateSession.isPending;

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto">
      <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('session.back')}
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display">
            {t('session.edit_session')} S{String(session.sessionNumber).padStart(2, '0')}
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            {t('session.form_type_label')} <strong className="capitalize">{session.type}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleteSession.isPending}
            className="btn-ghost text-bad hover:bg-bad-bg"
          >
            <Trash2 size={16} /> {t('common.delete')}
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="card p-5 mb-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="label">{t('session.form_date')}</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('session.form_status')}</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{t(`session.${o.labelKey}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t('session.form_duration')}</label>
            <input type="number" className="input" value={duration} onChange={(e) => setDuration(e.target.value ? parseInt(e.target.value) : '')} />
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
          {sessionRounds > 1 && (
            <div>
              <label className="label">{t('session.form_session_rounds')}</label>
              <input type="number" min={1} className="input" value={sessionRounds} onChange={(e) => setSessionRounds(Math.max(1, parseInt(e.target.value || '1', 10)))} />
            </div>
          )}
        </div>
      </div>

      {/* Warmup */}
      <div className="card p-5 mb-6">
        <label className="label">{t('session.form_warmup_label')}</label>
        <textarea className="input min-h-[70px]" value={warmup} onChange={(e) => setWarmup(e.target.value)} maxLength={noteMaxLength} />
      </div>

      {/* Groups */}
      <div className="mb-6 space-y-4">
        {groups.map((g, gi) => {
          return (
            <div key={g.id} className="card overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3 bg-surface-2 border-b border-line flex-wrap">
                <span className="font-semibold text-sm text-fg-muted">
                  {g.label || t('session.group_label', { n: gi + 1 })}
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  {g.format === 'standard' && (<>
                  <label className="text-xs text-fg-muted flex items-center gap-1">
                    {t('session.form_rounds')}
                    <InfoTooltip text={t('session.rounds_tooltip')} />
                  </label>
                  <input
                    type="number" min={1} className="input w-16 text-sm py-1"
                    value={g.rounds}
                    onChange={(e) => updateGroup(g.id, { rounds: parseInt(e.target.value || '1', 10) })}
                  />
                  <label className="text-xs text-fg-muted flex items-center gap-1">
                    {t('session.form_rest_round')}
                    <InfoTooltip text={t('session.rest_between_tooltip')} />
                  </label>
                  <input
                    type="number" min={0} className="input w-20 text-sm py-1"
                    value={g.restBetweenRoundsSec}
                    onChange={(e) => updateGroup(g.id, { restBetweenRoundsSec: e.target.value ? parseInt(e.target.value, 10) : '' })}
                  />
                  </>)}
                  <button type="button" onClick={() => toggleCollapse(g.id)} className="btn-ghost py-1 px-2 text-fg-muted">
                    {g.collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </button>
                  {groups.length > 1 && (
                    <button type="button" onClick={() => removeGroup(g.id)} className="text-fg-muted hover:text-bad p-1">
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
                          previous={session?.previousExercises?.[r.exerciseId]}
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
                        <label className="text-xs text-fg-muted flex items-center gap-1">
                          {t('session.form_pairing_rest_label')}
                        </label>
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
                            previous={session?.previousExercises?.[r.exerciseId]}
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

                  <div className="flex items-center gap-2 mt-2">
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
        <div className="flex gap-2">
          <button type="button" onClick={addGroup} className="btn-outline flex-1">
            <Plus size={14} /> {t('session.form_add_group')}
          </button>
        </div>
      </div>

      {/* Note */}
      <div className="card p-5 mb-6 space-y-4">
        <div>
          <label className="label">{t('session.general_notes_title')}</label>
          <textarea className="input min-h-[70px]" value={generalNotes} onChange={(e) => setGeneralNotes(e.target.value)} maxLength={noteMaxLength} />
        </div>
      </div>

      <div className="card p-5 bg-accent/10 border-accent/40 mb-6">
        <label className="label text-link">{t('session.form_next_focus_label')}</label>
        <textarea className="input min-h-[60px]" value={nextFocus} onChange={(e) => setNextFocus(e.target.value)} maxLength={noteMaxLength} />
      </div>

      {formError && (
        <div className="mt-4 p-3 rounded-sm bg-bad-bg border border-bad/30 text-bad text-sm">{formError}</div>
      )}

      <div className="sticky bottom-0 -mx-4 sm:mx-0 px-4 sm:px-0 py-3 sm:py-0 bg-surface/95 sm:bg-transparent backdrop-blur-sm sm:backdrop-blur-none border-t sm:border-t-0 border-line flex flex-col-reverse sm:flex-row sm:justify-between gap-2 sm:gap-0">
        <button type="button" onClick={() => nav(-1)} className="btn-ghost justify-center">{t('common.cancel')}</button>
        <button type="button" onClick={handleSave} className="btn-primary justify-center" disabled={isPending}>
          {isPending ? <><Loader2 size={15} className="animate-spin" /> {t('common.saving')}</> : t('session.save_changes')}
        </button>
      </div>
    </div>
  );
}
