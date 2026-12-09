import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Dumbbell, Users, LogOut, Settings as SettingsIcon, Shield, LayoutDashboard, Menu, X, Calendar as Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTrainerSettings } from '../hooks/useTrainerSettings';
import { useAuth } from '../hooks/useAuth';

export default function Layout() {
  const [settings] = useTrainerSettings();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [drawerOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const logoTile = (size: string) => (
    <div className={`font-display flex shrink-0 items-center justify-center overflow-hidden rounded-[13px] bg-linear-to-br from-accent to-[#9fd45b] text-on-accent shadow-md shadow-accent/25 ring-1 ring-accent/30 ${size}`}>
      {settings.logoDataUrl ? (
        <img src={settings.logoDataUrl} alt="Logo" className="h-full w-full bg-white object-contain" />
      ) : (
        settings.logoInitials
      )}
    </div>
  );
  const displayName = settings.name !== 'Personal Trainer' ? settings.name : (user?.name ?? 'Personal Trainer');

  // Barra laterale scura: voci in alto, account in fondo.
  const sidebar = (
    <>
      <div className="flex items-center gap-3 px-5 pt-7 pb-6">
        {logoTile('h-10 w-10 text-lg')}
        <div className="flex min-w-0 flex-col leading-none">
          <span className="font-display truncate text-[19px] text-on-ink" title={displayName}>{displayName}</span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-accent/80">TrainingData</span>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 pb-4">
        <NavItem to="/dashboard" icon={<LayoutDashboard size={18} />} label={t('sidebar.dashboard')} onClick={() => setDrawerOpen(false)} />
        <NavItem to="/clients" icon={<Users size={18} />} label={t('sidebar.clients')} onClick={() => setDrawerOpen(false)} />
        <NavItem to="/exercises" icon={<Dumbbell size={18} />} label={t('sidebar.exercises')} onClick={() => setDrawerOpen(false)} />
        <NavItem to="/settings" icon={<SettingsIcon size={18} />} label={t('sidebar.settings')} onClick={() => setDrawerOpen(false)} />
        {user?.role === 'admin' && <NavItem to="/admin" icon={<Shield size={18} />} label={t('sidebar.admin')} onClick={() => setDrawerOpen(false)} />}
      </nav>
      <div className="mx-4 mb-5 flex items-center gap-3 rounded-2xl bg-ink-soft p-3 ring-1 ring-white/10">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-deep text-sm font-bold text-accent ring-1 ring-accent/30">
          {(user?.name ?? displayName).charAt(0).toUpperCase()}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-bold text-on-ink">{user?.name ?? displayName}</span>
          <span className="truncate text-[11px] font-semibold text-on-ink-muted" title={user?.email}>{user?.email ?? ''}</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-on-ink-muted transition-colors hover:bg-ink hover:text-on-ink"
          aria-label={t('sidebar.logout')}
          title={t('sidebar.logout')}
        >
          <LogOut size={18} />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between bg-ink px-4 text-on-ink lg:hidden">
        <div className="flex min-w-0 items-center gap-3">
          {logoTile('h-9 w-9 text-base')}
          <div className="font-display max-w-[200px] truncate text-lg text-on-ink">{displayName}</div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-on-ink-muted hover:bg-ink-soft"
          aria-label={t('sidebar.open_menu')}
        >
          <Menu size={22} />
        </button>
      </header>

      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-ink text-on-ink lg:flex">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 no-print" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col bg-ink text-on-ink">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-6 flex h-10 w-10 items-center justify-center rounded-xl text-on-ink-muted hover:bg-ink-soft"
              aria-label={t('sidebar.close_menu')}
            >
              <X size={20} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="flex-1 overflow-auto min-w-0">
        <Outlet />
      </main>
    </div>
  );
}

function NavItem({ to, icon, label, locked, onClick }: { to: string; icon: React.ReactNode; label: string; locked?: boolean; onClick?: () => void }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `flex h-11 shrink-0 items-center gap-3 rounded-xl px-3.5 text-[15px] transition-colors ${
          isActive ? 'bg-accent font-bold text-on-accent shadow-sm shadow-accent/25' : 'font-semibold text-on-ink-muted hover:bg-ink-soft hover:text-on-ink'
        }`
      }
    >
      {icon}
      <span className="flex-1">{label}</span>
      {locked && <Lock size={12} className="shrink-0 opacity-70" />}
    </NavLink>
  );
}
