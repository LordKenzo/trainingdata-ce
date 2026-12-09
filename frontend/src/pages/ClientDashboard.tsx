import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, Plus, Calendar, Clock, Loader2, Pencil, Trash2,
} from 'lucide-react';
import { useClient } from '../api/queries';
import { useDeleteClient } from '../api/mutations';
import { formatDateIt, daysSince } from '../lib/utils';

type Tab = 'overview' | 'sessions' | 'profile';

const ALL_TABS = new Set<Tab>(['overview', 'sessions', 'profile']);

export default function ClientDashboard() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { data: client, isLoading, error } = useClient(slug);
  // Tab persistita nell'URL (?tab=) così il back del browser ripristina la tab attiva
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as Tab | null;
  const tab: Tab = tabParam && ALL_TABS.has(tabParam) ? tabParam : 'overview';
  const setTab = (next: Tab) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next === 'overview') params.delete('tab');
      else params.set('tab', next);
      return params;
    }, { replace: true });
  };
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteClient = useDeleteClient();
  const [sessStatusFilter, setSessStatusFilter] = useState('all');
  const [sessPage, setSessPage]                 = useState(1);

  const { t } = useTranslation();
  const tabLabel = useTabLabel();

  if (isLoading) {
    return <div className="p-8 flex items-center gap-2 text-fg-muted">
      <Loader2 className="animate-spin" size={16} /> {t('clients.loading')}
    </div>;
  }
  if (error) return <div className="p-8 text-bad text-sm">{t('common.error')}: {(error as Error).message}</div>;
  if (!client) return <div className="p-8">{t('clients.not_found')}</div>;

  const sessions = [...client.sessions].sort((a, b) => a.date.localeCompare(b.date));
  const last = sessions[sessions.length - 1];

  const totalDuration = sessions.reduce((a, s) => a + (s.durationMin ?? 0), 0);
  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto">
      <button
        onClick={() => nav('/clients')}
        className="btn-ghost mb-4 -ml-2"
      >
        <ArrowLeft size={16} /> {t('clients.list.title')}
      </button>

      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display">{client.name}</h1>
          <p className="text-sm text-fg-muted mt-1">
            {[
              client.age ? t('clients.dash.label_age_years', { age: client.age }) : null,
              client.level || null,
              t('clients.dash.client_since', { date: formatDateIt(client.startDate) }),
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to={`/clients/${client.slug}/edit`}
            className="btn-outline"
            title={t('clients.dash.edit_title')}
          >
            <Pencil size={16} /> {t('common.edit')}
          </Link>
          <Link to={`/sessions/new?clientSlug=${client.slug}`} className="btn-primary">
            <Plus size={16} /> {t('clients.dash.new_session')}
          </Link>
        </div>
      </div>

      <div className="border-b border-line mb-6 -mx-4 sm:mx-0 px-4 sm:px-0 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {(['overview', 'sessions', 'profile'] as Tab[])
            .map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                tab === t
                  ? 'border-brand-600 text-link'
                  : 'border-transparent text-fg-muted hover:text-fg'
              }`}
            >
              {tabLabel(t)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Kpi icon={<Calendar size={16} />} label={t('clients.dash.kpi_sessions')} value={String(sessions.length)} />
            <Kpi icon={<Clock size={16} />} label={t('clients.dash.kpi_minutes')} value={String(totalDuration)} />
          </div>

          {last && (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">{t('clients.dash.section_last_session')}</h3>
                <Link to={`/sessions/${last.slug}`} className="text-sm text-link hover:underline">
                  {t('clients.dash.last_session_link')}
                </Link>
              </div>
              <div className="text-sm text-fg-muted">
                <span className="font-medium">S{String(last.sessionNumber).padStart(2, '0')}</span>
                {' · '}{formatDateIt(last.date)} ({daysSince(last.date)}gg fa){' · '}{last.durationMin}min
              </div>
              {last.generalNotes && (
                <p className="text-sm text-fg mt-3 italic">"{last.generalNotes}"</p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'sessions' && (() => {
        const SESS_PAGE_SIZE = 15;

        const reversed = [...sessions].reverse();
        const filtered = reversed.filter((s) => {
          if (sessStatusFilter !== 'all' && s.status !== sessStatusFilter) return false;
          return true;
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / SESS_PAGE_SIZE));
        const currentPage = Math.min(sessPage, totalPages);
        const paged = filtered.slice((currentPage - 1) * SESS_PAGE_SIZE, currentPage * SESS_PAGE_SIZE);

        const setFilter = (status: string) => {
          setSessStatusFilter(status);
          setSessPage(1);
        };

        return (
          <div className="space-y-3">
            {/* Filtri */}
            <div className="flex flex-wrap gap-2 items-center">
              {/* Stato */}
              <div className="flex gap-1 bg-surface-2 rounded-lg p-1">
                {(['all', 'effettuata', 'da_effettuare', 'bozza'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setFilter(v)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                      sessStatusFilter === v
                        ? 'bg-surface text-fg shadow-xs'
                        : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    {v === 'all' ? t('clients.dash.filter_all') : v === 'effettuata' ? t('clients.dash.filter_done') : v === 'da_effettuare' ? t('clients.dash.filter_todo') : t('clients.dash.filter_draft')}
                  </button>
                ))}
              </div>

              {sessStatusFilter !== 'all' && (
                <button
                  onClick={() => setFilter('all')}
                  className="text-xs text-fg-muted hover:text-fg-muted underline"
                >
                  {t('clients.dash.reset_filters')}
                </button>
              )}

              <span className="text-xs text-fg-muted ml-auto">
                {filtered.length} {filtered.length === 1 ? t('clients.dash.session_singular') : t('clients.dash.session_plural')}
              </span>
            </div>

            {/* Lista */}
            {paged.length === 0 ? (
              <div className="text-center py-10 text-fg-muted text-sm">{t('clients.dash.no_sessions')}</div>
            ) : (
              paged.map((s) => {
                const exCount = s.exercisesCount ?? s.groups.reduce((n, g) => n + g.exercises.length, 0);
                const wCount  = s.warningsCount ?? s.groups.flatMap((g) => g.exercises).filter((e) => e.status === 'warning').length;
                return (
                  <Link
                    to={`/sessions/${s.slug}`}
                    key={s.id}
                    className="card p-4 block hover:shadow-md transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">S{String(s.sessionNumber).padStart(2, '0')}</span>
                          <span className="badge bg-surface-2 text-fg capitalize">{s.type}</span>
                          {s.variant && <span className="badge bg-warn-bg text-warn">varianti</span>}
                        </div>
                        <div className="text-sm text-fg-muted mt-1">
                          {formatDateIt(s.date)} · {s.durationMin}min · {exCount} esercizi
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-sm shrink-0">
                        {wCount > 0 && <span className="text-warn">⚠ {wCount}</span>}
                      </div>
                    </div>
                  </Link>
                );
              })
            )}

            {/* Paginazione */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setSessPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 text-sm border border-line rounded-lg disabled:opacity-40 hover:bg-surface-2"
                >
                  {t('clients.dash.pagination_prev')}
                </button>
                <span className="text-xs text-fg-muted">
                  {t('clients.dash.pagination_info', { current: currentPage, total: totalPages })}
                </span>
                <button
                  onClick={() => setSessPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 text-sm border border-line rounded-lg disabled:opacity-40 hover:bg-surface-2"
                >
                  {t('clients.dash.pagination_next')}
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'profile' && (
        <div>
          <div className="flex justify-between mb-4">
            <button
              onClick={() => { setDeleteConfirmName(''); setDeleteError(null); setShowDeleteModal(true); }}
              className="btn-ghost text-bad hover:bg-bad-bg"
            >
              <Trash2 size={16} /> {t('clients.dash.profile_delete')}
            </button>
            <Link to={`/clients/${client.slug}/edit`} className="btn-primary">
              <Pencil size={16} /> {t('clients.dash.profile_edit')}
            </Link>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
          <InfoCard title={t('clients.form.section_registry')}>
            <InfoRow label={t('clients.dash.label_name')} value={client.name} />
            <InfoRow label={t('clients.dash.label_age')} value={client.age ? t('clients.dash.label_age_years', { age: client.age }) : '—'} />
            <InfoRow label={t('clients.dash.label_gender')} value={client.gender} />
            <InfoRow label={t('clients.dash.label_frequency')} value={client.frequency} />
            <InfoRow label={t('clients.dash.label_level')} value={client.level} />
            <InfoRow label={t('clients.dash.label_client_since')} value={formatDateIt(client.startDate)} />
          </InfoCard>
          <InfoCard title={t('clients.dash.section_anamnesi')}>
            <InfoRow label={t('clients.form.label_sport_history')} value={client.sportHistory} />
            <InfoRow label={t('clients.form.label_injuries')} value={client.injuries} />
            <InfoRow label={t('clients.form.label_medical_notes')} value={client.medicalNotes} />
          </InfoCard>
          <InfoCard title={t('clients.dash.section_goals')}>
            <ul className="space-y-1 text-sm">
              {client.goals.map((g, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-link">•</span>{g}
                </li>
              ))}
            </ul>
          </InfoCard>
          <InfoCard title={t('clients.dash.section_critical')}>
            <ul className="space-y-1 text-sm">
              {client.criticalPoints.map((g, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-warn">⚠</span>{g}
                </li>
              ))}
            </ul>
          </InfoCard>

          </div>
        </div>
      )}

      {/* Modale eliminazione cliente */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4">
          <div className="bg-surface rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-bad-bg flex items-center justify-center shrink-0">
                <Trash2 size={20} className="text-bad" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{t('clients.dash.delete_title')}</h2>
                <p className="text-sm text-fg-muted">{t('clients.dash.delete_irreversible')}</p>
              </div>
            </div>

            <p className="text-sm text-fg mb-4"
              dangerouslySetInnerHTML={{ __html: t('clients.dash.delete_body', { name: `<strong>${client.name}</strong>` }) }}
            />

            <p className="text-sm text-fg mb-2"
              dangerouslySetInnerHTML={{ __html: t('clients.dash.delete_confirm_label', { name: `<strong>${client.name}</strong>` }) }}
            />
            <input
              className="input mb-4"
              placeholder={client.name}
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
            />

            {deleteError && (
              <p className="text-sm text-bad mb-3">{deleteError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="btn-ghost"
                disabled={deleteClient.isPending}
              >
                {t('common.cancel')}
              </button>
              <button
                disabled={deleteConfirmName !== client.name || deleteClient.isPending}
                onClick={async () => {
                  setDeleteError(null);
                  try {
                    await deleteClient.mutateAsync({ slug: client.slug });
                    nav('/clients');
                  } catch (e) {
                    setDeleteError((e as Error).message);
                  }
                }}
                className="btn-primary bg-red-600 hover:bg-red-700 disabled:opacity-40"
              >
                {deleteClient.isPending ? <><Loader2 size={14} className="animate-spin" /> {t('clients.dash.delete_loading')}</> : t('clients.dash.delete_btn')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function useTabLabel() {
  const { t } = useTranslation();
  return (tab: Tab) => ({
    overview: t('clients.dash.tab_overview'),
    sessions: t('clients.dash.tab_sessions'),
    profile: t('clients.dash.tab_profile'),
  }[tab]);
}

function Kpi({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-fg-muted text-xs mb-1">
        {icon} {label}
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-fg-muted mt-1">{sub}</div>}
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold mb-3">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm gap-4">
      <span className="text-fg-muted">{label}</span>
      <span className="text-fg text-right">{value}</span>
    </div>
  );
}

