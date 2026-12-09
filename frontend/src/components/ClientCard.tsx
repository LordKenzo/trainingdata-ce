import { Link } from 'react-router-dom';
import { Calendar, Activity } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Client } from '../types';

interface Props {
  client: Client;
}

export default function ClientCard({ client }: Props) {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'en' ? 'en-GB' : 'it-IT';

  const formattedStart = client.startDate
    ? new Date(client.startDate).toLocaleDateString(dateLocale, { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  return (
    <Link
      to={`/clients/${client.slug}`}
      className="card block p-5 transition hover:-translate-y-0.5 hover:shadow-panel"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.02em] text-fg">{client.name}</h3>
          <p className="text-xs text-fg-muted">
            {client.age ? t('clients.dash.label_age_years', { age: client.age }) + ' · ' : ''}
            {client.gender} · {client.level}
          </p>
        </div>
        <span className={`badge ${
          client.status === 'Attivo'    ? 'border-good/30 bg-good-bg text-good' :
          client.status === 'Pausa'     ? 'border-warn/30 bg-warn-bg text-warn' :
                                         'border-line bg-surface-2 text-fg-muted'
        }`}>
          {client.status === 'Attivo'    ? t('clients.form.status_active') :
           client.status === 'Pausa'     ? t('clients.form.status_pause') :
           client.status === 'Archiviato'? t('clients.form.status_archived') :
           client.status}
        </span>
      </div>

      <div className="space-y-2 text-sm">
        {formattedStart && (
          <div className="flex items-center gap-2 text-fg-muted">
            <Calendar size={14} />
            <span>{t('clients.card_started', { date: formattedStart })}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-fg-muted">
          <Activity size={14} />
          <span>{client.frequency}</span>
        </div>
      </div>
    </Link>
  );
}
