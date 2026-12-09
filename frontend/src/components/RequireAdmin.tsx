import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-bold text-bad mb-4">Accesso negato</h1>
          <p className="text-fg-muted mb-6">
            Questa pagina è riservata agli amministratori.
          </p>
          <a href="/clients" className="btn-primary inline-block">
            Torna alla dashboard
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
