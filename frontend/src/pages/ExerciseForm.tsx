import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, Loader2, X, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExercises, useMuscleGroups, useEquipmentLookup, useMuscleRoles } from '../api/queries';
import { useCreateExercise, useUpdateExercise, type CreateExerciseInput } from '../api/mutations';
import type { Discipline, ExerciseMode, ExerciseCategory, MovementPattern, MuscleRole } from '../types';
import { EXERCISE_CATEGORY_LABELS, MOVEMENT_PATTERNS, exerciseCategoryLabel, movementPatternLabel } from '../types';

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const EXERCISE_CATEGORIES = Object.keys(EXERCISE_CATEGORY_LABELS) as ExerciseCategory[];
const DISCIPLINES: Discipline[] = ['funzionale', 'pesi', 'mobility', 'cardio'];
const MODES: ExerciseMode[] = ['time', 'load', 'bodyweight'];

export default function ExerciseForm() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const { id: idParam } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(idParam);
  const copyOfId = searchParams.get('copy_of');

  const DISCIPLINE_LABELS: Record<Discipline, string> = {
    'funzionale':   t('exercise.discipline_funzionale'),
    'flow-motorio': t('exercise.discipline_flow'),
    'pesi':         t('exercise.discipline_pesi'),
    'mobility':     t('exercise.discipline_mobility'),
    'cardio':       t('exercise.discipline_cardio'),
  };
  const MODE_LABELS: Record<ExerciseMode, string> = {
    time:       t('exercise.mode_time'),
    load:       t('exercise.mode_load'),
    bodyweight: t('exercise.mode_bodyweight'),
  };

  const { data: allExercises, isLoading } = useExercises();
  const { data: muscleGroups } = useMuscleGroups();
  const { data: muscleRoles = [] } = useMuscleRoles();
  const { data: equipmentOptions } = useEquipmentLookup();
  const createMut = useCreateExercise();
  const updateMut = useUpdateExercise();

  const existing = useMemo(
    () => (isEdit && allExercises ? allExercises.find((e) => e.id === idParam) : undefined),
    [isEdit, idParam, allExercises],
  );
  const copySource = useMemo(
    () => (!isEdit && copyOfId && allExercises ? allExercises.find((e) => e.id === copyOfId) : undefined),
    [isEdit, copyOfId, allExercises],
  );

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [discipline, setDiscipline] = useState<Discipline>('funzionale');
  const [defaultMode, setDefaultMode] = useState<ExerciseMode>('time');
  const [cueTecnici, setCueTecnici] = useState('');
  const [muscles, setMuscles] = useState<{ id: string; role: MuscleRole }[]>([]);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [exerciseCategory, setExerciseCategory] = useState<ExerciseCategory | ''>('');
  const [movementPattern, setMovementPattern] = useState<MovementPattern | ''>('');
  const [classificationOpen, setClassificationOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooltipOpenId, setTooltipOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setSlug(existing.slug);
    setSlugTouched(true);
    setDiscipline(existing.discipline);
    setDefaultMode(existing.defaultMode);
    setCueTecnici(existing.cueTecnici ?? '');
    setMuscles(
      existing.muscles.length > 0
        ? existing.muscles
        : [
            ...existing.primaryMuscles.map((id) => ({ id, role: 'prime_mover' as MuscleRole })),
            ...existing.secondaryMuscles.map((id) => ({ id, role: 'synergist' as MuscleRole })),
          ]
    );
    setEquipmentIds(existing.equipmentIds ?? []);
    setExerciseCategory((existing.exerciseCategory ?? '') as ExerciseCategory | '');
    setMovementPattern(existing.movementPattern ?? '');
    if (existing.exerciseCategory) setClassificationOpen(true);
  }, [existing]);

  useEffect(() => {
    if (!copySource) return;
    const copiedName = t('exercise.form_copy_prefix') + copySource.name;
    setName(copiedName);
    setSlug(slugify(copiedName));
    setDiscipline(copySource.discipline);
    setDefaultMode(copySource.defaultMode);
    setCueTecnici(copySource.cueTecnici ?? '');
    setMuscles(
      copySource.muscles.length > 0
        ? copySource.muscles
        : [
            ...copySource.primaryMuscles.map((id) => ({ id, role: 'prime_mover' as MuscleRole })),
            ...copySource.secondaryMuscles.map((id) => ({ id, role: 'synergist' as MuscleRole })),
          ]
    );
    setEquipmentIds(copySource.equipmentIds ?? []);
    setExerciseCategory((copySource.exerciseCategory ?? '') as ExerciseCategory | '');
    setMovementPattern(copySource.movementPattern ?? '');
    if (copySource.exerciseCategory) setClassificationOpen(true);
  }, [copySource]); // eslint-disable-line react-hooks/exhaustive-deps

  const onName = (v: string) => { setName(v); if (!slugTouched) setSlug(slugify(v)); };

  const toggleEquipment = (id: string) => {
    setEquipmentIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const addMuscle = (mid: string) => setMuscles((prev) => prev.find((m) => m.id === mid) ? prev : [...prev, { id: mid, role: 'prime_mover' }]);
  const removeMuscle = (mid: string) => setMuscles((prev) => prev.filter((m) => m.id !== mid));
  const updateMuscleRole = (mid: string, role: MuscleRole) => setMuscles((prev) => prev.map((m) => m.id === mid ? { ...m, role } : m));

  const submit = async () => {
    setError(null);
    if (!name.trim()) return setError(t('exercise.form_err_name'));
    const payload: CreateExerciseInput = {
      name: name.trim(), slug: slug || undefined, discipline, default_mode: defaultMode,
      cue_tecnici: cueTecnici.trim() || undefined,
      muscles, equipment_ids: equipmentIds,
      exercise_category: exerciseCategory || null,
      movement_pattern: movementPattern || null,
    };
    try {
      if (isEdit && idParam) { await updateMut.mutateAsync({ id: idParam, input: payload }); }
      else { await createMut.mutateAsync(payload); }
      nav('/exercises');
    } catch (e) { setError((e as Error).message); }
  };

  if (isEdit && isLoading) {
    return (
      <div className="p-8 flex items-center gap-2 text-fg-muted">
        <Loader2 className="animate-spin" size={16} /> {t('exercise.form_loading')}
      </div>
    );
  }
  if (isEdit && !existing) {
    return (
      <div className="p-8">
        <p className="text-bad">{t('exercise.form_not_found')}</p>
        <Link to="/exercises" className="btn-ghost mt-4">{t('exercise.form_back_catalog')}</Link>
      </div>
    );
  }

  const pending = createMut.isPending || updateMut.isPending;

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('common.back')}
      </button>

      <h1 className="text-2xl font-display mb-6">
        {isEdit ? t('exercise.form_title_edit') : copySource ? t('exercise.form_title_duplicate') : t('exercise.form_title_new')}
      </h1>

      <div className="card p-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('exercise.form_name_label')}</label>
            <input className="input" value={name} onChange={(e) => onName(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('exercise.form_discipline_label')}</label>
            <select className="input" value={discipline} onChange={(e) => setDiscipline(e.target.value as Discipline)}>
              {DISCIPLINES.map((d) => <option key={d} value={d}>{DISCIPLINE_LABELS[d]}</option>)}
            </select>
          </div>
          <div>
            <label className="label">{t('exercise.form_mode_label')}</label>
            <select className="input" value={defaultMode} onChange={(e) => setDefaultMode(e.target.value as ExerciseMode)}>
              {MODES.map((m) => <option key={m} value={m}>{MODE_LABELS[m]}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label">{t('exercise.form_cue_label')}</label>
            <textarea
              className="input min-h-[70px]"
              value={cueTecnici}
              onChange={(e) => setCueTecnici(e.target.value)}
              placeholder={t('exercise.form_cue_placeholder')}
            />
          </div>
        </div>
      </div>

      <div className="card p-5 mb-6">
        <h3 className="font-semibold mb-3">{t('exercise.form_muscles_title')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-fg-muted mb-2">{t('exercise.form_muscles_hint')}</p>
            <div className="flex flex-wrap gap-2">
              {(muscleGroups ?? []).map((m) => {
                const selected = muscles.some((x) => x.id === m.id);
                return (
                  <button key={m.id} type="button" onClick={() => addMuscle(m.id)} disabled={selected}
                    className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${selected ? 'bg-surface-2 border-line text-fg-muted cursor-default' : 'bg-surface border-line text-fg-muted hover:border-accent/40 hover:text-link'}`}>
                    {(i18n.language === 'en' && m.name_en) ? m.name_en : m.name}
                  </button>
                );
              })}
            </div>
            {!muscleGroups?.length && <p className="text-xs text-fg-muted mt-3">{t('exercise.form_muscles_empty')}</p>}
          </div>
          <div>
            <p className="text-xs text-fg-muted mb-2">{t('exercise.form_muscles_selected', { n: muscles.length })}</p>
            {muscles.length === 0 && <p className="text-xs text-fg-muted italic">{t('exercise.form_muscles_none')}</p>}
            <div className="space-y-2">
              {muscles.map((entry) => {
                const mg = muscleGroups?.find((mg) => mg.id === entry.id);
                const muscleLabel = mg ? ((i18n.language === 'en' && mg.name_en) ? mg.name_en : mg.name) : entry.id;
                const roleMeta = muscleRoles.find((r) => r.slug === entry.role);
                return (
                  <div key={entry.id} className="flex items-center gap-2 bg-surface-2 rounded-lg px-3 py-2">
                    <span className="shrink-0 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: roleMeta?.color ?? '#94a3b8' }} />
                    <span className="text-sm font-medium flex-1 min-w-0 truncate">{muscleLabel}</span>
                    <div className="flex items-center gap-1">
                      <select
                        className="text-xs border border-line rounded-sm px-1.5 py-1 bg-surface"
                        value={entry.role}
                        onChange={(e) => updateMuscleRole(entry.id, e.target.value as MuscleRole)}
                      >
                        {muscleRoles.map((r) => <option key={r.slug} value={r.slug}>{(i18n.language === 'en' && r.label_en) ? r.label_en : r.label}</option>)}
                        {muscleRoles.length === 0 && <option value={entry.role}>{entry.role}</option>}
                      </select>
                      <div className="relative">
                        <button type="button"
                          onClick={() => setTooltipOpenId(tooltipOpenId === entry.id ? null : entry.id)}
                          className="text-fg-muted hover:text-fg-muted cursor-pointer">
                          <Info size={13} />
                        </button>
                        {tooltipOpenId === entry.id && roleMeta && (
                          <div className="absolute right-0 bottom-6 z-20 w-64 bg-fg text-canvas text-xs rounded-lg p-3 shadow-xl">
                            <p className="font-semibold mb-1">{(i18n.language === 'en' && roleMeta.label_en) ? roleMeta.label_en : roleMeta.label}</p>
                            <p className="text-fg-muted/60 leading-relaxed">{(i18n.language === 'en' && roleMeta.description_en) ? roleMeta.description_en : roleMeta.description}</p>
                            {roleMeta.example && <p className="text-fg-muted mt-1.5 italic">Es: {(i18n.language === 'en' && roleMeta.example_en) ? roleMeta.example_en : roleMeta.example}</p>}
                            <button type="button" onClick={() => setTooltipOpenId(null)} className="absolute top-1.5 right-2 text-fg-muted hover:text-white">
                              <X size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    <button type="button" onClick={() => removeMuscle(entry.id)} className="text-fg-muted hover:text-bad transition-colors ml-1">
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5 mb-6">
        <h3 className="font-semibold mb-2">{t('exercise.form_equipment_title')}</h3>
        <p className="text-xs text-fg-muted mb-4" dangerouslySetInnerHTML={{ __html: t('exercise.form_equipment_hint') }} />
        <div className="flex flex-wrap gap-2">
          {(equipmentOptions ?? []).map((eq) => {
            const selected = equipmentIds.includes(eq.id);
            const atLimit = equipmentIds.length >= 3 && !selected;
            return (
              <button key={eq.id} type="button" onClick={() => toggleEquipment(eq.id)} disabled={atLimit}
                className={`px-3 py-1.5 rounded-lg border text-sm ${selected ? 'bg-surface-2 border-line text-link' : 'bg-surface border-line text-fg-muted hover:border-line'} ${atLimit ? 'opacity-40 cursor-not-allowed' : ''}`}>
                {(i18n.language === 'en' && eq.label_en) ? eq.label_en : eq.label}
              </button>
            );
          })}
        </div>
        {!equipmentOptions?.length && <p className="text-xs text-fg-muted mt-3">{t('exercise.form_equipment_empty')}</p>}
        <p className="text-xs text-fg-muted mt-3">{t('exercise.form_equipment_selected', { n: equipmentIds.length })}</p>
      </div>

      <div className="card mb-6">
        <button type="button" onClick={() => setClassificationOpen((o) => !o)}
          className="w-full flex items-center justify-between p-5 text-left">
          <div>
            <span className="font-semibold">{t('exercise.form_classification_title')}</span>
            {exerciseCategory && (
              <span className="ml-2 text-xs text-link">{exerciseCategoryLabel(exerciseCategory, i18n.language)}</span>
            )}
            {movementPattern && (
              <span className="ml-2 text-xs text-fg-muted">{movementPatternLabel(movementPattern, i18n.language)}</span>
            )}
          </div>
          {classificationOpen ? <ChevronDown size={16} className="text-fg-muted" /> : <ChevronRight size={16} className="text-fg-muted" />}
        </button>
        {classificationOpen && (
          <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <label className="label">{t('exercise.form_category_label')}</label>
              <select className="input" value={exerciseCategory}
                onChange={(e) => setExerciseCategory(e.target.value as ExerciseCategory | '')}>
                <option value="">{t('exercise.form_category_none')}</option>
                {EXERCISE_CATEGORIES.map((c) => <option key={c} value={c}>{exerciseCategoryLabel(c, i18n.language)}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="exercise-movement-pattern">{t('exercise.form_pattern_label')}</label>
              <select id="exercise-movement-pattern" className="input" value={movementPattern} onChange={(e) => setMovementPattern(e.target.value as MovementPattern | '')}>
                <option value="">{t('exercise.form_pattern_none')}</option>
                {MOVEMENT_PATTERNS.map((p) => <option key={p} value={p}>{movementPatternLabel(p, i18n.language)}</option>)}
              </select>
              <p className="mt-1 text-xs text-fg-muted">{t('exercise.form_pattern_hint')}</p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-sm bg-bad-bg border border-bad/30 text-bad text-sm">{error}</div>
      )}

      <div className="flex justify-between">
        <Link to="/exercises" className="btn-ghost">{t('common.cancel')}</Link>
        <button type="button" onClick={submit} disabled={pending} className="btn-primary">
          {pending ? t('common.saving') : isEdit ? t('common.save') : t('exercise.form_create')}
        </button>
      </div>
    </div>
  );
}
