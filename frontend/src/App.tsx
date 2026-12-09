import { lazy, Suspense } from 'react';
import { ThemeSync } from './theme';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import RequireAdmin from './components/RequireAdmin';
import { ConfirmProvider } from './hooks/useConfirm';
import Login from './pages/Login';

import { useBuildVersionGuard } from './hooks/useBuildVersionGuard';
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const TrainersPage = lazy(() => import('./pages/admin/TrainersPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ClientsList = lazy(() => import('./pages/ClientsList'));
const ClientDashboard = lazy(() => import('./pages/ClientDashboard'));
const ClientForm = lazy(() => import('./pages/ClientForm'));
const SessionDetail = lazy(() => import('./pages/SessionDetail'));
const SessionForm = lazy(() => import('./pages/SessionForm'));
const SessionEditForm = lazy(() => import('./pages/SessionEditForm'));
const ExercisesList = lazy(() => import('./pages/ExercisesList'));
const ExerciseForm = lazy(() => import('./pages/ExerciseForm'));
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail'));
const Settings = lazy(() => import('./pages/Settings'));

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-[40vh] text-fg-muted">
      Caricamento…
    </div>
  );
}

export default function App() {
  useBuildVersionGuard();
  return (
    <ConfirmProvider>
    <ThemeSync />
    <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />

        {/* Change password — richiede auth ma non layout completo */}
        <Route path="/change-password" element={<RequireAuth><ChangePasswordPage /></RequireAuth>} />

        {/* Authenticated area */}
        <Route element={<RequireAuth><Layout /></RequireAuth>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/clients" element={<ClientsList />} />
          <Route path="/clients/new" element={<ClientForm />} />
          <Route path="/exercises" element={<ExercisesList />} />
          <Route path="/exercises/new" element={<ExerciseForm />} />
          <Route path="/exercises/:id/edit" element={<ExerciseForm />} />
          <Route path="/exercises/:id" element={<ExerciseDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/clients/:slug" element={<ClientDashboard />} />
          <Route path="/clients/:slug/edit" element={<ClientForm />} />
          <Route path="/sessions/new" element={<SessionForm />} />
          <Route path="/sessions/:slug" element={<SessionDetail />} />
          <Route path="/sessions/:slug/edit" element={<SessionEditForm />} />

          {/* Admin area — dentro Layout per mantenere la sidebar */}
          <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
          <Route path="/admin/trainers" element={<RequireAdmin><TrainersPage /></RequireAdmin>} />
        </Route>

        {/* PDF preview: auth required but no layout chrome */}

        {/* Catch-all: redirect to landing */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </ConfirmProvider>
  );
}
