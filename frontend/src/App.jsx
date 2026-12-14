import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import AppShell from './components/AppShell.jsx';
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const TeacherPage = lazy(() => import('./pages/TeacherPage.jsx'));
const TeacherOverviewPage = lazy(() => import('./pages/TeacherOverviewPage.jsx'));
const HomeroomPage = lazy(() => import('./pages/HomeroomPage.jsx'));
const HomeroomPrintPage = lazy(() => import('./pages/HomeroomPrintPage.jsx'));

function LoadingScreen() {
  return (
    <div className="session-loading-screen" role="status" aria-label="Memeriksa sesi pengguna">
      <div className="session-loading-content">
        <div className="session-spinner" aria-hidden="true">
          <span className="session-spinner-core" />
          <span className="session-spinner-orbit" />
        </div>
        <p className="session-loading-title">Memeriksa sesi pengguna</p>
        <p className="session-loading-caption">Mohon tunggu sebentar</p>
      </div>
    </div>
  );
}

function ProtectedLayout({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!roles.some((role) => user.roles?.includes(role))) return <Navigate to={defaultPath(user)} replace />;
  return <AppShell />;
}

function defaultPath(user) {
  if (user?.roles?.includes('ADMIN')) return '/admin';
  if (user?.roles?.includes('GURU_MAPEL')) return '/teacher/overview';
  if (user?.roles?.includes('WALI_KELAS')) return '/homeroom';
  return '/login';
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return <Navigate to={user ? defaultPath(user) : '/login'} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen />}>
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['GURU_MAPEL']} />}>
        <Route path="/teacher" element={<TeacherPage />} />
        <Route path="/teacher/overview" element={<TeacherOverviewPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WALI_KELAS']} />}>
        <Route path="/homeroom" element={<HomeroomPage />} />
        <Route path="/homeroom/print" element={<HomeroomPrintPage />} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
    </Suspense>
  );
}
