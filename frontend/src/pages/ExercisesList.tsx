import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Pencil, Trash2, Eye, Copy, Search, X, Dumbbell } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExercises, useMuscleRoles } from '../api/queries';
import { useDeleteExercise } from '../api/mutations';
import { muscleNameLocalized } from '../lib/muscles';
import type { MuscleRole } from '../types';
import { MOVEMENT_PATTERNS, exerciseCategoryLabel, movementPatternLabel } from '../types';
import type { MovementPattern } from '../types';
import { useConfirm } from '../hooks/useConfirm';

const ROLE_DISPLAY_ORDER: MuscleRole[] = [
  'prime_mover', 'antagonist', 'synergist',
  'stabilizer_proximal', 'stabilizer_distal', 'fixator',
];

function groupMusclesByRole(muscles: { id: string; role: MuscleRole }[]) {
  const map = new Map<MuscleRole, string[]>();
  for (const { id, role } of muscles) {
    const list = map.get(role) ?? [];
    list.push(id);
    map.set(role, list);
  }
  return [...map.entries()].sort(([a], [b]) => {
    const ai = ROLE_DISPLAY_ORDER.indexOf(a as MuscleRole);
    const bi = ROLE_DISPLAY_ORDER.indexOf(b as MuscleRole);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

const DISCIPLINES = ['funzionale', 'pesi', 'mobility', 'cardio', 'flow-motorio'] as const;

export default function ExercisesList() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState('');
  const [patternFilter, setPatternFilter] = useState<MovementPattern | ''>('');

  const { data: exercises, isLoading } = useExercises();
  const { data: muscleRolesData = [] } = useMuscleRoles();
  const rolesMeta = useMemo(() => new Map(muscleRolesData.map((r) => [r.slug, r])), [muscleRolesData]);

  const deleteExercise = useDeleteExercise();
  const confirm = useConfirm();

  const isSearching = search.trim() !== '' || disciplineFilter !== '' || patternFilter !== '';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (exercises ?? []).filter((ex) => {
      const matchesText = !q || ex.name.toLowerCase().includes(q);
      const matchesDiscipline = !disciplineFilter || ex.discipline === disciplineFilter;
      const matchesPattern = !patternFilter || ex.movementPattern === patternFilter;
      return matchesText && matchesDiscipline && matchesPattern;
    });
  }, [exercises, search, disciplineFilter, patternFilter]);

  const clearSearch = () => { setSearch(''); setDisciplineFilter(''); setPatternFilter(''); };

  const handleDeleteExercise = async (id: string, name: string) => {
    const ok = await confirm({ title: t('exercise.delete_exercise_title', { name }), danger: true });
    if (!ok) return;
    await deleteExercise.mutateAsync(id);
  };

  const ExerciseRow = ({ ex }: { ex: typeof filtered[0] }) => (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-line bg-surface hover:bg-surface-2 group">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-sm">{ex.name}</span>
          <span className="text-xs px-1.5 py-0.5 rounded-sm bg-surface-2 text-fg-muted capitalize">{ex.discipline}</span>
          <span className="text-xs px-1.5 py-0.5 rounded-sm bg-surface-2 text-fg-muted">{ex.defaultMode}</span>
          {ex.exerciseCategory && (
            <span className="text-xs px-1.5 py-0.5 rounded-sm bg-surface-2 text-link border border-line">
              {exerciseCategoryLabel(ex.exerciseCategory, i18n.language)}
            </span>
          )}
          {ex.movementPattern && (
            <span className="text-xs px-1.5 py-0.5 rounded-sm bg-surface-2 text-fg-muted border border-line">
              {movementPatternLabel(ex.movementPattern, i18n.language)}
            </span>
          )}
        </div>
        {ex.muscles.length > 0 ? (
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
            {groupMusclesByRole(ex.muscles).slice(0, 4).map(([role, ids]) => {
              const meta = rolesMeta.get(role);
              return (
                <span key={role} className="flex items-center gap-1 text-xs text-fg-muted">
                  <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta?.color ?? '#94a3b8' }} />
                  <span className="text-fg-muted font-medium">{(i18n.language === 'en' && meta?.label_en) ? meta.label_en : (meta?.label ?? role)}:</span>
                  {ids.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}
                </span>
              );
            })}
          </div>
        ) : (ex.primaryMuscles.length > 0 || ex.secondaryMuscles.length > 0) && (
          <p className="text-xs text-fg-muted mt-0.5">
            {ex.primaryMuscles.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}
            {ex.secondaryMuscles.length > 0 && <span className="text-fg-muted/60"> · {ex.secondaryMuscles.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}</span>}
          </p>
        )}
      </div>
      <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition">
        <Link to={`/exercises/${ex.id}`} className="p-1.5 rounded-sm hover:bg-surface-2 text-fg-muted hover:text-fg" title={t('exercise.tip_view')}><Eye size={14} /></Link>
        <Link to={`/exercises/${ex.id}/edit`} className="p-1.5 rounded-sm hover:bg-surface-2 text-fg-muted hover:text-fg" title={t('exercise.tip_edit')}><Pencil size={14} /></Link>
        <Link to={`/exercises/new?copy_of=${ex.id}`} className="p-1.5 rounded-sm hover:bg-surface-2 text-fg-muted hover:text-fg" title={t('exercise.tip_duplicate')}><Copy size={14} /></Link>
        <button onClick={() => handleDeleteExercise(ex.id, ex.name)} disabled={deleteExercise.isPending} className="p-1.5 rounded-sm hover:bg-bad-bg text-fg-muted hover:text-bad disabled:opacity-50" title={t('exercise.tip_delete')}><Trash2 size={14} /></button>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display flex items-center gap-2">
            {t('exercise.title')}
          </h1>
          <p className="text-fg-muted text-sm mt-0.5">{t('exercise.subtitle')}</p>
        </div>
        <Link to="/exercises/new" className="btn-primary">
          <Plus size={16} /> {t('exercise.new_btn')}
        </Link>
      </div>

      <div className="mb-5 space-y-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none" />
          <input type="text" className="input w-full pl-9 pr-9" placeholder={t('exercise.search_placeholder')}
            value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg-muted">
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-fg-muted mr-1">{t('exercise.discipline_label')}</span>
          {DISCIPLINES.map((d) => (
            <button key={d} onClick={() => setDisciplineFilter(disciplineFilter === d ? '' : d)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors capitalize ${disciplineFilter === d ? 'bg-primary border-indigo-600 text-on-primary' : 'bg-surface border-line text-fg-muted hover:border-line hover:text-fg'}`}>
              {d}
            </button>
          ))}
          <select value={patternFilter} onChange={(e) => setPatternFilter(e.target.value as MovementPattern | '')}
            aria-label={t('exercise.form_pattern_label')}
            className="ml-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-fg-muted focus:outline-hidden focus:ring-2 focus:ring-focus">
            <option value="">{t('exercise.all_patterns')}</option>
            {MOVEMENT_PATTERNS.map((p) => <option key={p} value={p}>{movementPatternLabel(p, i18n.language)}</option>)}
          </select>
          {isSearching && (
            <button onClick={clearSearch} className="text-xs text-fg-muted hover:text-fg-muted ml-1 underline">
              {t('exercise.clear_filters')}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-fg-muted py-12 justify-center">
          <Loader2 className="animate-spin" size={16} /> {t('exercise.loading')}
        </div>
      ) : (exercises ?? []).length === 0 ? (
        <div className="text-center py-16 text-fg-muted">
          <Dumbbell size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t('exercise.empty_list')}</p>
          <p className="text-sm mt-1">{t('exercise.empty_list_hint')}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-fg-muted">
          <Search size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t('exercise.no_results')}</p>
          <p className="text-sm mt-1">{t('exercise.no_results_hint')}</p>
        </div>
      ) : (
        <div className="space-y-1">
          {isSearching && <p className="text-xs text-fg-muted mb-2">{t('exercise.found_count', { n: filtered.length })}</p>}
          {filtered.map((ex) => <ExerciseRow key={ex.id} ex={ex} />)}
        </div>
      )}
    </div>
  );
}
