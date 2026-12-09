import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Loader2, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useClients } from '../api/queries';
import ClientCard from '../components/ClientCard';
import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Segmented } from '../components/ui';
import type { ClientStatus } from '../types';

const PAGE_SIZE = 24;
const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function ClientsList() {
  const { t } = useTranslation();
  const { data: clients, isLoading, error } = useClients();
  // Ricerca, filtro stato e pagina nell'URL: il back dal dettaglio cliente li ripristina
  const [params, setParams] = useSearchParams();
  // Testo in stato locale (l'URL si aggiorna dopo: digitando veloce non si perdono caratteri)
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const status = (params.get('status') ?? 'all') as ClientStatus | 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const setParam = (key: string, value: string, empty: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value === empty) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    return next;
  }, { replace: true });

  useEffect(() => {
    if ((params.get('q') ?? '') !== query) setParam('q', query, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    return (clients ?? [])
      .filter((c) => status === 'all' || c.status === status)
      .filter((c) => !q || norm(c.name).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  }, [clients, query, status]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  if (isLoading) {
    return (
      <div className="page-shell flex items-center gap-2 text-fg-muted">
        <Loader2 className="animate-spin" size={16} /> {t('clients.list.loading')}
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-shell">
        <div className="card p-5 bg-bad-bg border-bad/30 text-bad text-sm">
          {t('common.error')}: {(error as Error).message}.
        </div>
      </div>
    );
  }

  const items = clients ?? [];

  return (
    <div className="page-shell max-w-6xl">
      <div className="page-header">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="page-title">{t('clients.list.title')}</h1>
          </div>
          <p className="page-subtitle">
            {`${items.length} ${items.length === 1 ? t('clients.list.singular') : t('clients.list.plural')}`}
          </p>
        </div>
        <Link to="/clients/new" className="btn-primary">
          <Plus size={16} /> {t('clients.new_client_btn')}
        </Link>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={t('clients.list.search_ph')} aria-label={t('clients.list.search_ph')} className="pl-9" />
          </div>
          <Segmented label={t('clients.list.status_filter')} value={status} onChange={(v) => setParam('status', v, 'all')}
            options={[
              { value: 'all', label: t('clients.list.status_all') },
              { value: 'Attivo', label: t('clients.form.status_active') },
              { value: 'Pausa', label: t('clients.form.status_pause') },
              { value: 'Archiviato', label: t('clients.form.status_archived') },
            ]} />
          {(query || status !== 'all') && (
            <span className="text-sm text-fg-muted">{t('clients.list.results', { count: filtered.length })}</span>
          )}
        </div>
      )}

      {items.length > 0 && filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center text-sm text-fg-muted">
          {t('clients.list.no_results')}
          <Button variant="secondary" size="sm" onClick={() => { setQuery(''); setParams(new URLSearchParams(), { replace: true }); }}>
            <X size={14} /> {t('clients.list.clear_filters')}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paged.map((c) => (
            <ClientCard key={c.id} client={c} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-between" aria-label={t('clients.list.pagination')}>
          <Button variant="secondary" size="sm" disabled={currentPage === 1}
            onClick={() => setParam('page', String(currentPage - 1), '1')}>{t('clients.dash.pagination_prev')}</Button>
          <span className="text-sm text-fg-muted">{t('clients.dash.pagination_info', { current: currentPage, total: totalPages })}</span>
          <Button variant="secondary" size="sm" disabled={currentPage === totalPages}
            onClick={() => setParam('page', String(currentPage + 1), '1')}>{t('clients.dash.pagination_next')}</Button>
        </nav>
      )}

    </div>
  );
}
