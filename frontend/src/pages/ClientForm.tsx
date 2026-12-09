import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useClient, useNoteMaxLength } from '../api/queries';
import {
  useCreateClient,
  useUpdateClient,
  type CreateClientInput,
} from '../api/mutations';
import type { Gender, ClientStatus } from '../types';

const slugify = (s: string) =>
  s.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface FormState {
  name: string;
  slug: string;
  slugTouched: boolean;
  startDate: string;
  birthdate: string;
  age: string;
  gender: Gender;
  height: string;
  initialWeight: string;
  frequency: string;
  level: string;
  status: ClientStatus;
  sportHistory: string;
  injuries: string;
  medicalNotes: string;
  notes: string;
  goals: string[];
  criticalPoints: string[];
}

export default function ClientForm() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const { slug: slugParam } = useParams();
  const isEdit = Boolean(slugParam);

  const empty: FormState = {
    name: '',
    slug: '',
    slugTouched: false,
    startDate: new Date().toISOString().slice(0, 10),
    birthdate: '',
    age: '',
    gender: 'F',
    height: '',
    initialWeight: '',
    frequency: t('clients.form.freq_2x'),
    level: t('clients.form.level_beginner'),
    status: 'Attivo',
    sportHistory: '',
    injuries: '',
    medicalNotes: '',
    notes: '',
    goals: [],
    criticalPoints: [],
  };

  const { data: existing, isLoading: loadingExisting } = useClient(slugParam);
  const createMut = useCreateClient();
  const updateMut = useUpdateClient();
  const noteMaxLength = useNoteMaxLength();
  const medicalNoteMax = useNoteMaxLength('client_medical');

  const [f, setF] = useState<FormState>(() => empty);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!isEdit || !existing) return;
    setF({
      name: existing.name,
      slug: existing.slug,
      slugTouched: true,
      startDate: existing.startDate ?? '',
      birthdate: existing.birthdate ?? '',
      age: existing.age != null ? String(existing.age) : '',
      gender: existing.gender,
      height: existing.height != null ? String(existing.height) : '',
      initialWeight: existing.initialWeight != null ? String(existing.initialWeight) : '',
      frequency: existing.frequency ?? '',
      level: existing.level ?? '',
      status: existing.status,
      sportHistory: existing.sportHistory ?? '',
      injuries: existing.injuries ?? '',
      medicalNotes: existing.medicalNotes ?? '',
      notes: existing.notes ?? '',
      goals: existing.goals ?? [],
      criticalPoints: existing.criticalPoints ?? [],
    });
  }, [isEdit, existing]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setF((p) => ({ ...p, [k]: v }));

  const onNameChange = (v: string) => {
    setF((p) => ({
      ...p,
      name: v,
      slug: p.slugTouched ? p.slug : slugify(v),
    }));
  };

  const addItem = (k: 'goals' | 'criticalPoints') =>
    setF((p) => ({ ...p, [k]: [...p[k], ''] }));
  const updateItem = (k: 'goals' | 'criticalPoints', i: number, v: string) =>
    setF((p) => ({ ...p, [k]: p[k].map((x, idx) => (idx === i ? v : x)) }));
  const removeItem = (k: 'goals' | 'criticalPoints', i: number) =>
    setF((p) => ({ ...p, [k]: p[k].filter((_, idx) => idx !== i) }));

  const submit = async () => {
    setError(null);
    if (!f.name.trim()) return setError(t('clients.form.err_name'));
    if (!f.startDate) return setError(t('clients.form.err_date'));

    const payload: CreateClientInput = {
      name: f.name.trim(),
      slug: f.slug || undefined,
      start_date: f.startDate,
      birthdate: f.birthdate || undefined,
      age: f.age ? parseInt(f.age, 10) : undefined,
      gender: f.gender,
      height: f.height ? parseInt(f.height, 10) : undefined,
      initial_weight: f.initialWeight ? parseFloat(f.initialWeight) : undefined,
      frequency: f.frequency || undefined,
      level: f.level || undefined,
      status: f.status,
      sport_history: f.sportHistory || undefined,
      injuries: f.injuries || undefined,
      medical_notes: f.medicalNotes || undefined,
      notes: f.notes || undefined,
      goals: f.goals.map((g) => g.trim()).filter(Boolean),
      critical_points: f.criticalPoints.map((c) => c.trim()).filter(Boolean),
    };

    try {
      if (isEdit && slugParam) {
        const updated = await updateMut.mutateAsync({ slug: slugParam, input: payload });
        nav(`/clients/${updated.slug}`);
      } else {
        const created = await createMut.mutateAsync(payload);
        nav(`/clients/${created.slug}`);
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="p-8 flex items-center gap-2 text-fg-muted">
        <Loader2 className="animate-spin" size={16} /> {t('clients.loading')}
      </div>
    );
  }
  if (isEdit && !existing) {
    return (
      <div className="p-8">
        <p className="text-bad">{t('clients.not_found')}</p>
        <Link to="/clients" className="btn-ghost mt-4">{t('clients.back_to_list')}</Link>
      </div>
    );
  }

  const pending = createMut.isPending || updateMut.isPending;

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <button onClick={() => nav(-1)} className="btn-ghost mb-4 -ml-2">
        <ArrowLeft size={16} /> {t('common.back')}
      </button>

      <h1 className="text-xl sm:text-2xl font-display mb-1">
        {isEdit ? t('clients.form.title_edit') : t('clients.form.title_new')}
      </h1>
      <p className="text-sm text-fg-muted mb-6">
        {isEdit ? existing?.name : t('clients.form.subtitle_new')}
      </p>

      {/* Anagrafica */}
      <div className="card p-5 mb-6">
        <h3 className="font-semibold mb-4">{t('clients.form.section_registry')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('clients.form.label_name')} *</label>
            <input className="input" value={f.name} onChange={(e) => onNameChange(e.target.value)} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_birthdate')}</label>
            <input type="date" className="input" value={f.birthdate} onChange={(e) => set('birthdate', e.target.value)} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_age')}</label>
            <input type="number" className="input" value={f.age} onChange={(e) => set('age', e.target.value)} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_gender')}</label>
            <select className="input" value={f.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
              <option value="F">F</option>
              <option value="M">M</option>
              <option value="X">X</option>
            </select>
          </div>
          <div>
            <label className="label">{t('clients.form.label_status')}</label>
            <select className="input" value={f.status} onChange={(e) => set('status', e.target.value as ClientStatus)}>
              <option value="Attivo">{t('clients.form.status_active')}</option>
              <option value="Pausa">{t('clients.form.status_pause')}</option>
              <option value="Archiviato">{t('clients.form.status_archived')}</option>
            </select>
          </div>
          <div>
            <label className="label">{t('clients.form.label_height')}</label>
            <input type="number" className="input" value={f.height} onChange={(e) => set('height', e.target.value)} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_weight')}</label>
            <input type="number" step="0.1" className="input" value={f.initialWeight} onChange={(e) => set('initialWeight', e.target.value)} />
          </div>
        </div>
      </div>

      {/* Percorso */}
      <div className="card p-5 mb-6">
        <h3 className="font-semibold mb-4">{t('clients.form.section_journey')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">{t('clients.form.label_start_date')} *</label>
            <input type="date" className="input" value={f.startDate} onChange={(e) => set('startDate', e.target.value)} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_frequency')}</label>
            <select className="input" value={f.frequency} onChange={(e) => set('frequency', e.target.value)}>
              <option value={t('clients.form.freq_1x')}>{t('clients.form.freq_1x')}</option>
              <option value={t('clients.form.freq_2x')}>{t('clients.form.freq_2x')}</option>
              <option value={t('clients.form.freq_3x')}>{t('clients.form.freq_3x')}</option>
              <option value={t('clients.form.freq_4x')}>{t('clients.form.freq_4x')}</option>
              <option value={t('clients.form.freq_5x')}>{t('clients.form.freq_5x')}</option>
            </select>
          </div>
          <div>
            <label className="label">{t('clients.form.label_level')}</label>
            <select className="input" value={f.level} onChange={(e) => set('level', e.target.value)}>
              <option value={t('clients.form.level_beginner')}>{t('clients.form.level_beginner')}</option>
              <option value={t('clients.form.level_intermediate')}>{t('clients.form.level_intermediate')}</option>
              <option value={t('clients.form.level_advanced')}>{t('clients.form.level_advanced')}</option>
              <option value={t('clients.form.level_athlete')}>{t('clients.form.level_athlete')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Anamnesi */}
      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">{t('clients.form.section_anamnesi')}</h3>
        </div>
        <div className="space-y-4">
          <div>
            <label className="label">{t('clients.form.label_sport_history')}</label>
            <textarea className="input min-h-[60px]" value={f.sportHistory} onChange={(e) => set('sportHistory', e.target.value)} maxLength={medicalNoteMax} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_injuries')}</label>
            <textarea className="input min-h-[60px]" value={f.injuries} onChange={(e) => set('injuries', e.target.value)} maxLength={medicalNoteMax} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_medical_notes')}</label>
            <textarea className="input min-h-[60px]" value={f.medicalNotes} onChange={(e) => set('medicalNotes', e.target.value)} maxLength={medicalNoteMax} />
          </div>
          <div>
            <label className="label">{t('clients.form.label_notes')}</label>
            <textarea
              className="input min-h-[80px]"
              value={f.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder={t('clients.form.notes_placeholder')}
              maxLength={noteMaxLength}
            />
          </div>
        </div>
      </div>

      {/* Obiettivi + criticità */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">{t('clients.form.section_goals')}</h3>
            <button type="button" className="btn-outline" onClick={() => addItem('goals')}>
              <Plus size={14} /> {t('clients.form.add_item')}
            </button>
          </div>
          <div className="space-y-2">
            {f.goals.length === 0 && <p className="text-sm text-fg-muted">{t('clients.form.no_goals')}</p>}
            {f.goals.map((g, i) => (
              <div key={i} className="flex gap-2">
                <input className="input flex-1" value={g} onChange={(e) => updateItem('goals', i, e.target.value)} />
                <button type="button" onClick={() => removeItem('goals', i)} className="text-fg-muted hover:text-bad p-2">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold flex items-center gap-2">
              {t('clients.form.section_critical')}
            </h3>
            <button type="button" className="btn-outline" onClick={() => addItem('criticalPoints')}>
              <Plus size={14} /> {t('clients.form.add_item')}
            </button>
          </div>
          <div className="space-y-2">
            {f.criticalPoints.length === 0 && <p className="text-sm text-fg-muted">{t('clients.form.no_critical')}</p>}
            {f.criticalPoints.map((c, i) => (
              <div key={i} className="flex gap-2">
                <input className="input flex-1" value={c} onChange={(e) => updateItem('criticalPoints', i, e.target.value)} />
                <button type="button" onClick={() => removeItem('criticalPoints', i)} className="text-fg-muted hover:text-bad p-2">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-sm bg-bad-bg border border-bad/30 text-bad text-sm">
          {error}
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 sm:mx-0 px-4 sm:px-0 py-3 sm:py-0 bg-surface/95 sm:bg-transparent backdrop-blur-sm sm:backdrop-blur-none border-t sm:border-t-0 border-line flex flex-col-reverse sm:flex-row sm:justify-between gap-2 sm:gap-0">
        <Link to={isEdit && slugParam ? `/clients/${slugParam}` : '/clients'} className="btn-ghost justify-center">
          {t('common.cancel')}
        </Link>
        <button type="button" onClick={submit} disabled={pending} className="btn-primary justify-center">
          {pending ? t('common.saving') : isEdit ? t('clients.form.save_changes') : t('clients.form.create_client')}
        </button>
      </div>
    </div>
  );
}
