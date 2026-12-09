import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { Trash2, Loader2, UserPlus } from 'lucide-react';

interface Trainer {
  id: string;
  name: string;
  email: string;
  created_at: string;
  role: 'admin' | 'trainer';
}

export default function TrainersPage() {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);

  // Nuovo account
  const [showCreate, setShowCreate] = useState(false);
  const [newTrainer, setNewTrainer] = useState({ name: '', email: '', password: '', role: 'trainer' });
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Eliminazione (conferma scrivendo l'email)
  const [deleteTarget, setDeleteTarget] = useState<Trainer | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setTrainers(await apiFetch<Trainer[]>('/api/admin/trainers'));
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await apiFetch('/api/admin/trainers', { method: 'POST', body: JSON.stringify(newTrainer) });
      setNewTrainer({ name: '', email: '', password: '', role: 'trainer' });
      setShowCreate(false);
      loadData();
    } catch (err) {
      setCreateError((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteTrainer = (trainer: Trainer) => {
    setDeleteTarget(trainer);
    setDeleteConfirmText('');
    setDeleteError(null);
  };

  const confirmExpectedText = () => (deleteTarget ? `ELIMINA ${deleteTarget.email}` : '');

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteConfirmText !== confirmExpectedText()) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await apiFetch(`/api/admin/trainers/${deleteTarget.id}`, { method: 'DELETE' });
      loadData();
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError((err as Error).message);
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <div className="p-4 sm:p-8"><p className="text-fg-muted">Caricamento...</p></div>;

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-fg">Trainer</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-fg-muted">Totale: {trainers.length}</span>
          <button onClick={() => setShowCreate(v => !v)} className="btn-primary">
            <UserPlus size={16} /> Nuovo trainer
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="mb-6 card p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Nuovo account</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium">Nome
              <input className="input" required value={newTrainer.name} onChange={e => setNewTrainer({ ...newTrainer, name: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Email
              <input className="input" type="email" required value={newTrainer.email} onChange={e => setNewTrainer({ ...newTrainer, email: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Password provvisoria
              <input className="input" type="text" minLength={8} required value={newTrainer.password} onChange={e => setNewTrainer({ ...newTrainer, password: e.target.value })} />
              <span className="text-xs font-normal text-fg-muted">Al primo accesso verrà chiesto di cambiarla</span>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Ruolo
              <select className="input" value={newTrainer.role} onChange={e => setNewTrainer({ ...newTrainer, role: e.target.value })}>
                <option value="trainer">Trainer</option>
                <option value="admin">Amministratore</option>
              </select>
            </label>
          </div>
          {createError && <p className="text-sm text-bad">{createError}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating && <Loader2 size={14} className="animate-spin" />} Crea account
            </button>
            <button type="button" className="btn-outline" onClick={() => setShowCreate(false)}>Annulla</button>
          </div>
        </form>
      )}

      {/* Mobile: card stack */}
      <div className="md:hidden space-y-3">
        {trainers.map(trainer => (
          <div key={trainer.id} className="bg-surface rounded-lg border border-line overflow-hidden">
            <div className="p-4">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="font-semibold text-fg truncate">{trainer.name}</div>
                  <div className="text-sm text-fg-muted truncate">{trainer.email}</div>
                </div>
                {trainer.role === 'admin' && <span className="px-2 py-0.5 text-xs rounded-full bg-surface-2 text-link font-medium shrink-0">Admin</span>}
              </div>
              <dl className="text-sm text-fg-muted space-y-1">
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Registrato</dt>
                  <dd>{new Date(trainer.created_at).toLocaleDateString('it-IT')}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-line text-sm">
                <button onClick={() => handleDeleteTrainer(trainer)} className="text-bad hover:text-bad">Elimina</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop: table */}
      <div className="hidden md:block bg-surface rounded-lg border border-line overflow-x-auto">
        <table className="min-w-full divide-y divide-line">
          <thead className="bg-surface-2">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-fg-muted uppercase">Nome</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-fg-muted uppercase">Email</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-fg-muted uppercase">Ruolo</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-fg-muted uppercase">Registrato</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-fg-muted uppercase">Azioni</th>
            </tr>
          </thead>
          <tbody className="bg-surface divide-y divide-line">
            {trainers.map(trainer => (
              <tr key={trainer.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-fg">
                  <div className="flex items-center gap-2">
                    {trainer.name}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg-muted">{trainer.email}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg-muted">{trainer.role === 'admin' ? 'Admin' : 'Trainer'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg-muted">
                  {new Date(trainer.created_at).toLocaleDateString('it-IT')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                  <button onClick={() => handleDeleteTrainer(trainer)} className="text-bad hover:text-bad">
                    Elimina
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex gap-6 text-sm">
        <Link to="/admin" className="text-fg-muted hover:text-fg">← Torna alla dashboard</Link>
      </div>

      {/* Conferma eliminazione */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-bad-bg flex items-center justify-center shrink-0">
                <Trash2 size={20} className="text-bad" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Elimina trainer</h2>
                <p className="text-sm text-fg-muted">Operazione irreversibile.</p>
              </div>
            </div>

            <p className="text-sm text-fg mb-4">
              Verranno eliminati il trainer <strong>{deleteTarget.name}</strong> e tutti i suoi dati (clienti, sedute).
            </p>

            <p className="text-sm text-fg mb-2">
              Digita <strong>{confirmExpectedText()}</strong> per confermare:
            </p>
            <input
              className="w-full border border-line rounded-lg px-3 py-2 text-sm mb-4 focus:outline-hidden focus:ring-2 focus:ring-red-400"
              placeholder={confirmExpectedText()}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
            />

            {deleteError && <p className="text-sm text-bad mb-3">{deleteError}</p>}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm rounded-lg border border-line hover:bg-surface-2"
                disabled={deleteLoading}
              >
                Annulla
              </button>
              <button
                disabled={deleteConfirmText !== confirmExpectedText() || deleteLoading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 flex items-center gap-2"
              >
                {deleteLoading && <Loader2 size={14} className="animate-spin" />}
                Elimina definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
