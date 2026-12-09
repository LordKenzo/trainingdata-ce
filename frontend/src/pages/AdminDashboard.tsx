import { Link } from 'react-router-dom';
import { Users, UserRound, Loader2, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../api/client';

interface AdminStats {
  total_trainers: number;
  new_this_month: number;
  total_clients: number;
}

function useAdminStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => apiFetch<AdminStats>('/api/admin/stats'),
    refetchInterval: 60_000,
  });
}

export default function AdminDashboard() {
  const { data: stats, isLoading, error } = useAdminStats();

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-display mb-1">Dashboard Admin</h1>
        <p className="text-fg-muted text-sm">Account, cataloghi e manutenzione dell'installazione</p>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-fg-muted mb-8">
          <Loader2 size={18} className="animate-spin" /> Caricamento statistiche…
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-bad bg-bad-bg border border-bad/30 rounded-lg p-4 mb-8">
          <AlertCircle size={18} /> Impossibile caricare le statistiche.
        </div>
      )}

      {stats && (
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <KpiCard
            icon={<Users className="text-link" size={24} />}
            label="Trainer"
            value={String(stats.total_trainers)}
            trend={stats.new_this_month > 0 ? `+${stats.new_this_month} questo mese` : 'Nessuno nuovo questo mese'}
          />
          <KpiCard
            icon={<UserRound className="text-good" size={24} />}
            label="Clienti"
            value={String(stats.total_clients)}
            trend="Di tutti i trainer"
          />
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        <ActionCard
          title="Trainer"
          description="Crea gli account dei trainer (non c'è la registrazione pubblica) ed elimina quelli non più usati"
          linkTo="/admin/trainers"
          linkLabel="Gestisci trainer"
        />
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, trend }: {
  icon: React.ReactNode; label: string; value: string; trend: string;
}) {
  return (
    <div className="card p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="p-2 bg-surface-2 rounded-lg">{icon}</div>
      </div>
      <div className="text-2xl font-bold mb-1">{value}</div>
      <div className="text-sm text-fg-muted mb-2">{label}</div>
      <div className="text-xs text-fg-muted">{trend}</div>
    </div>
  );
}

function ActionCard({ title, description, linkTo, linkLabel }: {
  title: string; description: string; linkTo: string; linkLabel: string;
}) {
  return (
    <div className="card p-6">
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-sm text-fg-muted mb-4">{description}</p>
      <Link to={linkTo} className="text-link text-sm font-medium hover:underline">
        {linkLabel} →
      </Link>
    </div>
  );
}
