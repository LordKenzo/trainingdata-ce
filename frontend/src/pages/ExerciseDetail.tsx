import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExercise, useMuscleRoles, useEquipmentLookup } from '../api/queries';
import { EXERCISE_CATEGORY_LABELS, movementPatternLabel } from '../types';
import type { MuscleRole } from '../types';
import { muscleNameLocalized } from '../lib/muscles';

const ROLE_ORDER: MuscleRole[] = [
  'prime_mover', 'antagonist', 'synergist',
  'stabilizer_proximal', 'stabilizer_distal', 'neutralizer',
  'fixator', 'decelerator', 'tonic', 'phasic',
  'co_contractor', 'auxiliary', 'respiratory_accessory',
];

function groupByRole(muscles: { id: string; role: MuscleRole }[]) {
  const map = new Map<MuscleRole, string[]>();
  for (const m of muscles) {
    if (!map.has(m.role)) map.set(m.role, []);
    map.get(m.role)!.push(m.id);
  }
  return [...map.entries()].sort(([a], [b]) => {
    const ai = ROLE_ORDER.indexOf(a);
    const bi = ROLE_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

export default function ExerciseDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();

  const { data: exercise, isLoading } = useExercise(id);
  const { data: muscleRolesData = [] } = useMuscleRoles();
  const { data: equipmentLookup = [] } = useEquipmentLookup();

  const rolesMeta = new Map(muscleRolesData.map((r) => [r.slug, r]));

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center text-fg-muted">
        <div className="animate-spin rounded-full h-6 w-6 border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!exercise) {
    return (
      <div className="p-8 max-w-3xl mx-auto">
        <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
          <ArrowLeft size={16} /> {t('common.back')}
        </button>
        <p className="text-fg-muted">{t('exercise.detail_not_found')}</p>
      </div>
    );
  }

  const muscleGroups = groupByRole(exercise.muscles);
  const isEn = i18n.language === 'en';
  const equipmentNames = (exercise.equipmentIds ?? []).map((eid) => {
    const eq = equipmentLookup.find((e) => e.id === eid);
    return eq ? ((isEn && eq.label_en) ? eq.label_en : eq.label) : eid;
  });

  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto">
      <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('common.back')}
      </button>

      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {exercise.discipline && <span className="badge capitalize">{exercise.discipline}</span>}
            {exercise.exerciseCategory && (
              <span className="badge bg-surface-2 border-line text-link">
                {EXERCISE_CATEGORY_LABELS[exercise.exerciseCategory] ?? exercise.exerciseCategory}
              </span>
            )}
            {exercise.movementPattern && (
              <span className="badge bg-warn-bg border-warn/30 text-warn" title={t('exercise.form_pattern_label')}>
                {movementPatternLabel(exercise.movementPattern, i18n.language)}
              </span>
            )}
          </div>
          <h1 className="text-3xl font-display">{exercise.name}</h1>
        </div>
        <Link to={`/exercises/${exercise.id}/edit`} className="btn-primary shrink-0">
          <Pencil size={15} /> {t('exercise.detail_edit_btn')}
        </Link>
      </div>

      {exercise.cueTecnici && (
        <section className="card p-5 mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-2">{t('exercise.detail_technical_notes')}</h2>
          <p className="text-sm leading-7 whitespace-pre-line">{exercise.cueTecnici}</p>
        </section>
      )}

      {muscleGroups.length > 0 && (
        <section className="card p-5 mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-4">{t('exercise.detail_muscles')}</h2>
          <div className="space-y-3">
            {muscleGroups.map(([role, ids]) => {
              const meta = rolesMeta.get(role);
              const color = meta?.color ?? '#94a3b8';
              return (
                <div key={role} className="flex items-start gap-3">
                  <span className="mt-1 shrink-0 h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-fg">{(isEn && meta?.label_en) ? meta.label_en : (meta?.label ?? role)}</span>
                      {meta?.description && (
                        <span className="hidden sm:inline text-xs text-fg-muted">— {(isEn && meta.description_en) ? meta.description_en : meta.description}</span>
                      )}
                    </div>
                    <p className="text-sm text-fg-muted mt-0.5">{ids.map(id => muscleNameLocalized(id, i18n.language)).join(' · ')}</p>
                    {meta?.example && (
                      <p className="text-xs text-fg-muted italic mt-0.5">{t('exercise.detail_example')} {(isEn && meta.example_en) ? meta.example_en : meta.example}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {exercise.muscles.length === 0 && exercise.primaryMuscles.length > 0 && (
            <div className="text-sm text-fg-muted space-y-1">
              {exercise.primaryMuscles.length > 0 && (
                <p><span className="font-medium">{t('exercise.detail_primary')}</span> {exercise.primaryMuscles.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}</p>
              )}
              {exercise.secondaryMuscles.length > 0 && (
                <p><span className="font-medium">{t('exercise.detail_secondary')}</span> {exercise.secondaryMuscles.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}</p>
              )}
            </div>
          )}
        </section>
      )}

      {equipmentNames.length > 0 && (
        <section className="card p-5 mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-3">{t('exercise.detail_equipment')}</h2>
          <div className="flex flex-wrap gap-2">
            {equipmentNames.map((eq) => (
              <span key={eq} className="badge bg-surface-2 border-line text-fg">{eq}</span>
            ))}
          </div>
        </section>
      )}

      {muscleGroups.length === 0 && equipmentNames.length === 0 && !exercise.cueTecnici && (
        <div className="card p-8 text-center text-fg-muted">
          <div className="text-4xl mb-3 opacity-30">💪</div>
          <p className="text-sm">{t('exercise.detail_empty')}</p>
          <Link to={`/exercises/${exercise.id}/edit`} className="btn-outline mt-4 inline-flex">
            <Pencil size={14} /> {t('exercise.detail_add_details')}
          </Link>
        </div>
      )}
    </div>
  );
}
