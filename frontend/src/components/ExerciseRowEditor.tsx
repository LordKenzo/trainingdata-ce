/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react';
import { Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ExercisePicker from './ExercisePicker';
import type { ExerciseStatus, LoadType, PreviousExerciseData } from '../types';

export interface ExerciseRow {
  id: string;
  exerciseId: string;
  exerciseName: string;
  loadType: LoadType;
  durationMmSs: string;
  workMmSs: string;
  restMmSs: string;
  sets: number | '';
  reps: number | '';
  laps: number | '';
  intensityPct: number | '';
  loadPercent: number | '';
  weightKg: number | '';
  loadText: string;
  /** Distanza (corsa/sprint): metri per ripetizione, tempo e passo obiettivo, recupero. */
  distanceM: number | '';
  distTimeMmSs: string;
  distPaceMmSs: string;
  distRestMmSs: string;
  status: ExerciseStatus;
  isNew: boolean;
  feedback: string;
  rpeTarget: number | '';
  rpeActual: number | '';
}

export function makeExerciseRow(overrides: Partial<ExerciseRow> = {}): ExerciseRow {
  return {
    id: Math.random().toString(36).slice(2, 9),
    exerciseId: '',
    exerciseName: '',
    loadType: 'load',
    durationMmSs: '01:00',
    workMmSs: '00:40',
    restMmSs: '00:20',
    sets: 3,
    reps: 10,
    laps: '',
    intensityPct: '',
    loadPercent: 80,
    weightKg: '',
    loadText: '',
    distanceM: '',
    distTimeMmSs: '',
    distPaceMmSs: '',
    distRestMmSs: '',
    status: 'ok',
    isNew: false,
    feedback: '',
    rpeTarget: '',
    rpeActual: '',
    ...overrides,
  };
}

interface Props {
  row: ExerciseRow;
  index: number;
  previous?: PreviousExerciseData;
  onChange: (patch: Partial<ExerciseRow>) => void;
  onRemove: () => void;
  onIndexClick?: () => void;
  selected?: boolean;
}

const STATUS_ICON: Record<ExerciseStatus, string> = { ok: '✅', warning: '⚠️', fail: '❌' };

export default function ExerciseRowEditor({ row, index, previous, onChange, onRemove, onIndexClick, selected }: Props) {
  const { t } = useTranslation();
  const r = row;
  const [trackingOpen, setTrackingOpen] = useState(
    !!(r.rpeTarget || r.rpeActual || r.feedback || r.status !== 'ok' || r.isNew),
  );

  return (
    <div className="group/row relative bg-surface border border-line rounded-lg hover:border-line transition-colors">
      {/* Row number pill — cliccabile se onIndexClick è passato */}
      {onIndexClick ? (
        <button
          type="button"
          onClick={onIndexClick}
          title={t('session.row_select_superset')}
          className={`absolute -left-3 top-3 w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold transition-colors ${
            selected
              ? 'bg-indigo-500 border-focus text-white'
              : 'bg-surface-2 border-line text-fg-muted hover:bg-surface-2 hover:border-line hover:text-fg'
          }`}
        >
          {index + 1}
        </button>
      ) : (
        <div className="absolute -left-3 top-3 w-6 h-6 rounded-full bg-surface-2 border border-line flex items-center justify-center text-[11px] font-bold text-fg-muted">
          {index + 1}
        </div>
      )}

      <div className="pl-5 pr-2 py-2.5">
        {/* ── Line 1: Exercise + Mode + Params ───────────── */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-full sm:w-auto sm:min-w-[180px] sm:flex-1">
            <ExercisePicker
              value={r.exerciseId}
              exerciseName={r.exerciseName}
              onChange={(exerciseId, exerciseName) => onChange({ exerciseId, exerciseName })}
              allowCreate
            />
          </div>

          <select
            className="input py-1.5 text-sm w-full sm:w-28 shrink-0"
            value={r.loadType}
            onChange={(e) => onChange({ loadType: e.target.value as LoadType })}
          >
            <option value="load">{t('session.load_type_load')}</option>
            <option value="1rm_percent">{t('session.load_type_1rm')}</option>
            <option value="duration">{t('session.load_type_duration')}</option>
            <option value="interval">{t('session.load_type_interval')}</option>
            <option value="laps">{t('session.load_type_laps')}</option>
            <option value="distance">{t('session.load_type_distance')}</option>
          </select>

          {/* ── Inline params based on loadType ───── */}
          {r.loadType === 'load' && (
            <>
              <input type="number" className="input py-1.5 text-sm w-16" placeholder={t('program.label_sets')} title={t('program.label_sets')} value={r.sets} onChange={(e) => onChange({ sets: e.target.value ? parseInt(e.target.value, 10) : '' })} />
              <span className="text-fg-muted/60 text-xs">×</span>
              <input type="number" className="input py-1.5 text-sm w-16" placeholder={t('program.label_reps')} title={t('program.label_reps')} value={r.reps} onChange={(e) => onChange({ reps: e.target.value ? parseInt(e.target.value, 10) : '' })} />
            </>
          )}

          {r.loadType === '1rm_percent' && (
            <OneRmInline row={r} onChange={onChange} />
          )}

          {r.loadType === 'duration' && (
            <input className="input py-1.5 text-sm w-20 font-mono" placeholder="mm:ss" title={t('session.load_type_duration')} value={r.durationMmSs} onChange={(e) => onChange({ durationMmSs: e.target.value })} />
          )}

          {r.loadType === 'interval' && (
            <>
              <input className="input py-1.5 text-sm w-16 font-mono" placeholder="Work" title={t('session.row_work_title')} value={r.workMmSs} onChange={(e) => onChange({ workMmSs: e.target.value })} />
              <span className="text-fg-muted/60 text-xs">/</span>
              <input className="input py-1.5 text-sm w-16 font-mono" placeholder="Rest" title={t('session.row_rest_title')} value={r.restMmSs} onChange={(e) => onChange({ restMmSs: e.target.value })} />
              <select
                className="input py-1.5 text-sm w-28"
                title={t('session.row_intensity_title')}
                value={r.intensityPct === '' ? '' : String(r.intensityPct)}
                onChange={(e) => onChange({ intensityPct: e.target.value === '' ? '' : parseInt(e.target.value, 10) })}
              >
                <option value="">{t('session.row_intensity_default')}</option>
                <option value="65">{t('session.row_intensity_low')}</option>
                <option value="80">{t('session.row_intensity_medium')}</option>
                <option value="95">{t('session.row_intensity_high')}</option>
                <option value="110">{t('session.row_intensity_max')}</option>
              </select>
            </>
          )}

          {r.loadType === 'distance' && (
            <>
              <input type="number" min={1} className="input py-1.5 text-sm w-14" placeholder={t('session.row_dist_reps')} title={t('session.row_dist_reps')} value={r.sets} onChange={(e) => onChange({ sets: e.target.value ? parseInt(e.target.value, 10) : '' })} />
              <span className="text-fg-muted/60 text-xs">×</span>
              <input type="number" min={1} className="input py-1.5 text-sm w-20" placeholder="m" title={t('session.row_dist_m')} value={r.distanceM} onChange={(e) => onChange({ distanceM: e.target.value ? parseInt(e.target.value, 10) : '' })} />
              <span className="text-fg-muted text-xs">m</span>
              <span className="text-fg-muted text-xs">{t('session.row_dist_time_lbl')}</span>
              <input className="input py-1.5 text-sm w-20 font-mono" placeholder={t('session.row_dist_time_ph')} title={t('session.row_dist_time')} value={r.distTimeMmSs} onChange={(e) => onChange({ distTimeMmSs: e.target.value })} />
              <span className="text-fg-muted text-xs">{t('session.row_dist_pace_lbl')}</span>
              <input className="input py-1.5 text-sm w-20 font-mono" placeholder={t('session.row_dist_pace_ph')} title={t('session.row_dist_pace')} value={r.distPaceMmSs} onChange={(e) => onChange({ distPaceMmSs: e.target.value })} />
              <span className="text-fg-muted text-xs">{t('session.row_dist_rest_lbl')}</span>
              <input className="input py-1.5 text-sm w-20 font-mono" placeholder={t('session.row_dist_rest_ph')} title={t('session.row_dist_rest')} value={r.distRestMmSs} onChange={(e) => onChange({ distRestMmSs: e.target.value })} />
            </>
          )}

          {r.loadType === 'laps' && (
            <input type="number" className="input py-1.5 text-sm w-20" placeholder={t('session.load_type_laps')} title={t('session.load_type_laps')} value={r.laps} onChange={(e) => onChange({ laps: e.target.value ? parseInt(e.target.value, 10) : '' })} />
          )}

          {/* Weight + load notes */}
          {r.loadType !== 'distance' && (
            <input type="number" step="0.5" className="input py-1.5 text-sm w-20" placeholder="kg" title={t('session.row_weight_title')} value={r.weightKg} onChange={(e) => onChange({ weightKg: e.target.value ? parseFloat(e.target.value) : '' })} />
          )}
          <input className="input py-1.5 text-sm flex-1 min-w-[100px]" placeholder={t('session.row_load_notes_ph')} title={t('session.row_load_notes_title')} value={r.loadText} onChange={(e) => onChange({ loadText: e.target.value })} />

          {/* Action buttons */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setTrackingOpen(!trackingOpen)}
              className={`p-1.5 rounded-sm transition-colors ${trackingOpen ? 'bg-accent/10 text-link' : 'text-fg-muted hover:text-fg-muted'}`}
              title="Tracking"
            >
              {trackingOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            <button type="button" onClick={onRemove} className="p-1.5 text-fg-muted/60 hover:text-bad transition-colors" aria-label={t('session.row_remove')}>
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* ── Previous session hint ───── */}
        {previous && (
          <div className="text-[11px] text-fg-muted mt-1 flex items-center gap-1.5 pl-0.5">
            <span className="font-medium text-fg-muted">{t('session.row_previous_label')}</span>
            {previous.sets && previous.reps && <span>{previous.sets}×{previous.reps}</span>}
            {previous.weightKg ? <span>{previous.weightKg}kg</span> : null}
            {previous.loadPercent ? <span>{previous.loadPercent}% 1-RM</span> : null}
            {previous.rpeActual ? <span>RPE {previous.rpeActual}</span> : null}
          </div>
        )}

        {/* ── Tracking section (collapsible) ───── */}
        {trackingOpen && (
          <div className="mt-2 pt-2 border-t border-dashed border-line flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-fg-muted uppercase w-8">RPE⬇</span>
              <input
                type="number" min={1} max={10} className="input py-1 text-sm w-12 text-center"
                placeholder="—"
                value={r.rpeTarget}
                onChange={(e) => onChange({ rpeTarget: e.target.value ? parseInt(e.target.value, 10) : '' })}
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-fg-muted uppercase w-8">RPE⬆</span>
              <div className="relative">
                <input
                  type="number" min={1} max={10} className="input py-1 text-sm w-12 text-center"
                  placeholder="—"
                  value={r.rpeActual}
                  onChange={(e) => onChange({ rpeActual: e.target.value ? parseInt(e.target.value, 10) : '' })}
                />
                {r.rpeTarget !== '' && r.rpeActual !== '' && <RpeBadge target={r.rpeTarget} actual={r.rpeActual} />}
              </div>
            </div>
            <select className="input py-1 text-sm w-28" value={r.status} onChange={(e) => onChange({ status: e.target.value as ExerciseStatus })}>
              <option value="ok">✅ {t('session.exercise_status_ok')}</option>
              <option value="warning">⚠️ {t('session.exercise_status_warning')}</option>
              <option value="fail">❌ {t('session.exercise_status_fail')}</option>
            </select>
            <input className="input py-1 text-sm flex-1 min-w-[120px]" placeholder="Feedback..." value={r.feedback} onChange={(e) => onChange({ feedback: e.target.value })} />
            <label className="flex items-center gap-1 text-[11px] text-fg-muted cursor-pointer shrink-0">
              <input type="checkbox" checked={r.isNew} onChange={(e) => onChange({ isNew: e.target.checked })} className="rounded-sm w-3.5 h-3.5" />
              {t('session.row_tracking_label')}
            </label>
          </div>
        )}

        {/* Compact tracking indicator when closed */}
        {!trackingOpen && (r.rpeTarget || r.rpeActual || r.feedback || r.status !== 'ok') && (
          <div className="mt-1 flex items-center gap-2 text-[11px] text-fg-muted pl-0.5">
            {r.status !== 'ok' && <span>{STATUS_ICON[r.status]}</span>}
            {r.rpeTarget && <span>RPE⬇{r.rpeTarget}</span>}
            {r.rpeActual && <span>RPE⬆{r.rpeActual}</span>}
            {r.rpeTarget !== '' && r.rpeActual !== '' && (
              <span className={`font-bold ${Math.abs(Number(r.rpeActual) - Number(r.rpeTarget)) <= 1 ? 'text-good' : 'text-bad'}`}>
                ({Number(r.rpeActual) - Number(r.rpeTarget) > 0 ? '+' : ''}{Number(r.rpeActual) - Number(r.rpeTarget)})
              </span>
            )}
            {r.feedback && <span className="truncate max-w-[200px]">💬 {r.feedback}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

function OneRmInline({
  row,
  onChange,
}: {
  row: ExerciseRow;
  onChange: (patch: Partial<ExerciseRow>) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <input type="number" className="input py-1.5 text-sm w-16" placeholder={t('program.label_sets')} title={t('program.label_sets')} value={row.sets} onChange={(e) => onChange({ sets: e.target.value ? parseInt(e.target.value, 10) : '' })} />
      <span className="text-fg-muted/60 text-xs">×</span>
      <input type="number" className="input py-1.5 text-sm w-16" placeholder={t('program.label_reps')} title={t('program.label_reps')} value={row.reps} onChange={(e) => onChange({ reps: e.target.value ? parseInt(e.target.value, 10) : '' })} />
      <span className="text-fg-muted/60 text-xs">@</span>
      <input
        type="number" min={1} max={120} step={5}
        className="input py-1.5 text-sm w-16"
        placeholder="%"
        title={t('session.load_type_1rm')}
        value={row.loadPercent}
        onChange={(e) => onChange({ loadPercent: e.target.value ? Math.min(120, Math.max(1, parseInt(e.target.value, 10))) : '' })}
      />
      <span className="text-fg-muted text-xs">%</span>
    </>
  );
}

function RpeBadge({ target, actual }: { target: number; actual: number }) {
  const { t } = useTranslation();
  const diff = actual - target;
  const absDiff = Math.abs(diff);
  const cls = absDiff === 0
    ? 'bg-good-bg text-good'
    : absDiff === 1
    ? 'bg-warn-bg text-warn'
    : 'bg-bad-bg text-bad';
  const label = diff === 0 ? '=' : diff > 0 ? `+${diff}` : `${diff}`;
  return (
    <span className={`absolute -top-1 -right-1 text-[10px] font-bold px-1 rounded-full ${cls}`} title={t('session.row_rpe_badge_title', { target, actual })}>
      {label}
    </span>
  );
}
