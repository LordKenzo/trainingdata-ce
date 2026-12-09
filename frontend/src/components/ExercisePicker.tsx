/**
 * ExercisePicker — modale per selezionare un esercizio con navigazione cartelle e ricerca.
 */
import { useState, useMemo } from 'react';
import { Search, X, Dumbbell, Loader2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExercises, useMuscleGroups, useMuscleRoles } from '../api/queries';
import { useCreateExercise } from '../api/mutations';
import { muscleNameLocalized } from '../lib/muscles';
import type { ExerciseCategory, MuscleRole } from '../types';
import { EXERCISE_CATEGORY_LABELS, exerciseCategoryLabel } from '../types';

interface Props {
  value: string;
  exerciseName?: string;
  onChange: (exerciseId: string, exerciseName: string) => void;
  placeholder?: string;
  allowCreate?: boolean;
}

export default function ExercisePicker({ value, exerciseName, onChange, placeholder, allowCreate = false }: Props) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<MuscleRole | null>(null);

  const createExercise = useCreateExercise();
  const { data: muscleGroups = [] } = useMuscleGroups();
  const { data: muscleRolesData = [] } = useMuscleRoles();
  const rolesMeta = useMemo(() => new Map(muscleRolesData.map((r) => [r.slug, r])), [muscleRolesData]);

  const PICKER_ROLES: { slug: MuscleRole; label: string }[] = [
    { slug: 'prime_mover',         label: t('exercise.role_prime_mover') },
    { slug: 'synergist',           label: t('exercise.role_synergist') },
    { slug: 'antagonist',          label: t('exercise.role_antagonist') },
    { slug: 'stabilizer_proximal', label: t('exercise.role_stabilizer') },
    { slug: 'fixator',             label: t('exercise.role_fixator') },
  ];

  const disciplineLabel = (d: string) => {
    const map: Record<string, string> = {
      'forza':        t('exercise.discipline_forza'),
      'cardio':       t('exercise.discipline_cardio'),
      'flow-motorio': t('exercise.discipline_flow'),
      'mobilità':     t('exercise.discipline_mobilita'),
      'stretching':   t('exercise.discipline_stretching'),
      'altro':        t('exercise.discipline_altro'),
      'funzionale':   t('exercise.discipline_funzionale'),
      'pesi':         t('exercise.discipline_pesi'),
      'mobility':     t('exercise.discipline_mobility'),
    };
    return map[d] ?? d;
  };

  const isSearching = search.trim().length > 0;
  const isFiltering = isSearching || categoryFilter !== null || muscleFilter !== null;

  const { data: exercises = [] } = useExercises();

  const filtered = useMemo(() => {
    let result = exercises;
    if (categoryFilter) result = result.filter((ex) => ex.exerciseCategory === categoryFilter);
    if (muscleFilter) {
      result = result.filter((ex) => {
        if (ex.muscles.length > 0) return ex.muscles.some((m) => m.id === muscleFilter && (roleFilter === null || m.role === roleFilter));
        return ex.primaryMuscles.includes(muscleFilter) || ex.secondaryMuscles.includes(muscleFilter);
      });
    }
    if (isSearching) {
      const q = search.toLowerCase();
      result = result.filter((ex) => ex.name.toLowerCase().includes(q) || disciplineLabel(ex.discipline).toLowerCase().includes(q));
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercises, isSearching, search, categoryFilter, muscleFilter, roleFilter]);

  const hasExactMatch = useMemo(() => {
    const q = search.trim().toLowerCase();
    return !q || filtered.some((ex) => ex.name.toLowerCase() === q);
  }, [filtered, search]);

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter(null);
    setMuscleFilter(null);
    setRoleFilter(null);
  };

  const handleSelect = (exerciseId: string, name: string) => {
    onChange(exerciseId, name);
    setOpen(false);
    resetFilters();
  };

  const handleClose = () => { setOpen(false); resetFilters(); };

  const handleCreate = async () => {
    const name = search.trim();
    if (!name) return;
    const created = await createExercise.mutateAsync({ name, discipline: 'funzionale' });
    handleSelect(created.id, created.name);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`input text-left flex items-center justify-between gap-2 w-full ${value ? 'text-fg' : 'text-fg-muted'}`}
      >
        <span className="truncate">{exerciseName || placeholder || `— ${t('exercise.picker_title')} —`}</span>
        <Dumbbell size={14} className="shrink-0 text-fg-muted" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={handleClose} />
          <div className="relative z-10 bg-surface rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] sm:max-h-[80vh]">

            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="font-semibold text-lg">{t('exercise.picker_title')}</h2>
              <button type="button" onClick={handleClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-fg-muted">
                <X size={18} />
              </button>
            </div>

            <div className="px-5 pb-2">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
                <input
                  autoFocus
                  type="text"
                  className="input pl-9"
                  placeholder={t('exercise.picker_search_placeholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-1.5 px-5 pb-2 overflow-x-auto scrollbar-hide">
              {(Object.keys(EXERCISE_CATEGORY_LABELS) as ExerciseCategory[]).map((cat) => (
                <button key={cat} type="button"
                  onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
                  className={`shrink-0 text-xs px-2.5 py-1 rounded-full border transition ${categoryFilter === cat ? 'bg-primary border-indigo-600 text-on-primary' : 'bg-surface border-line text-fg-muted hover:border-line hover:text-fg'}`}>
                  {exerciseCategoryLabel(cat, i18n.language)}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 px-5 pb-3 overflow-x-auto scrollbar-hide">
              {muscleGroups.map((mg) => (
                <button key={mg.id} type="button"
                  onClick={() => { if (muscleFilter === mg.id) { setMuscleFilter(null); setRoleFilter(null); } else { setMuscleFilter(mg.id); setRoleFilter(null); } }}
                  className={`shrink-0 text-xs px-2.5 py-1 rounded-full border transition ${muscleFilter === mg.id ? 'bg-rose-600 border-rose-600 text-white' : 'bg-surface border-line text-fg-muted hover:border-bad/30 hover:text-bad'}`}>
                  {(i18n.language === 'en' && mg.name_en) ? mg.name_en : mg.name}
                </button>
              ))}
            </div>

            {muscleFilter && (
              <div className="flex gap-1.5 px-5 pb-3 overflow-x-auto scrollbar-hide">
                <span className="shrink-0 text-xs text-fg-muted self-center mr-1">{t('exercise.picker_role_label')}</span>
                {PICKER_ROLES.map((r) => {
                  const meta = rolesMeta.get(r.slug);
                  const isActive = roleFilter === r.slug;
                  return (
                    <button key={r.slug} type="button"
                      onClick={() => setRoleFilter(isActive ? null : r.slug)}
                      className={`shrink-0 text-xs px-2.5 py-1 rounded-full border transition flex items-center gap-1 ${isActive ? 'text-white border-transparent' : 'bg-surface border-line text-fg-muted hover:border-line'}`}
                      style={isActive ? { backgroundColor: meta?.color ?? '#64748b', borderColor: meta?.color ?? '#64748b' } : {}}>
                      {!isActive && <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta?.color ?? '#94a3b8' }} />}
                      {r.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="h-px bg-surface-2 mx-5" />

            <div className="overflow-y-auto flex-1 px-5 py-3 space-y-1">
              {filtered.map((ex) => (
                <button key={ex.id} type="button" onClick={() => handleSelect(ex.id, ex.name)}
                  className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition ${ex.id === value ? 'bg-surface-2 border border-line' : 'hover:bg-surface-2'}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{ex.name}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded-sm bg-surface-2 text-fg-muted">
                        {disciplineLabel(ex.discipline)}
                      </span>
                    </div>
                    {ex.muscles.length > 0 ? (
                      <p className="text-xs text-fg-muted mt-0.5 truncate flex items-center gap-1.5 flex-wrap">
                        {ex.muscles.slice(0, 3).map(({ id, role }) => {
                          const meta = rolesMeta.get(role);
                          return (
                            <span key={id} className="flex items-center gap-0.5">
                              <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta?.color ?? '#94a3b8' }} />
                              {muscleNameLocalized(id, i18n.language)}
                            </span>
                          );
                        })}
                        {ex.muscles.length > 3 && <span className="text-fg-muted/60">+{ex.muscles.length - 3}</span>}
                      </p>
                    ) : ex.primaryMuscles.length > 0 && (
                      <p className="text-xs text-fg-muted mt-0.5 truncate">{ex.primaryMuscles.map(id => muscleNameLocalized(id, i18n.language)).join(', ')}</p>
                    )}
                  </div>
                  {ex.id === value && <span className="text-xs text-link font-medium shrink-0 pt-0.5">✓</span>}
                </button>
              ))}

              {allowCreate && search.trim() && !hasExactMatch && (
                <button type="button" onClick={handleCreate} disabled={createExercise.isPending}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-left text-link hover:bg-surface-2 border-t border-line mt-1">
                  {createExercise.isPending
                    ? <Loader2 size={15} className="animate-spin shrink-0" />
                    : <Plus size={15} className="shrink-0" />
                  }
                  <span className="text-sm">
                    {createExercise.isPending ? t('exercise.picker_creating') : t('exercise.combobox_create', { name: search.trim() })}
                  </span>
                </button>
              )}

              {!isFiltering && filtered.length === 0 && !allowCreate && (
                <div className="text-center py-10 text-fg-muted">
                  <Dumbbell size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">{t('exercise.picker_empty')}</p>
                </div>
              )}
              {isFiltering && filtered.length === 0 && (
                <div className="text-center py-10 text-fg-muted">
                  <Search size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">{t('exercise.picker_no_results')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
