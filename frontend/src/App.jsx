import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import AppShell from './components/AppShell.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import TeacherPage from './pages/TeacherPage.jsx';
import HomeroomPage from './pages/HomeroomPage.jsx';

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-sm rounded-lg border border-line bg-white p-6" role="status" aria-label="Memeriksa sesi pengguna">
        <div className="flex items-center gap-3"><div className="skeleton-shimmer h-10 w-10 rounded-lg" /><div className="min-w-0 flex-1"><div className="skeleton-shimmer h-3.5 w-28 rounded" /><div className="skeleton-shimmer mt-2 h-3 w-40 rounded" /></div></div>
        <div className="skeleton-shimmer mt-7 h-3 w-full rounded" /><div className="skeleton-shimmer mt-3 h-3 w-5/6 rounded" />
        <p className="mt-5 text-center text-xs text-muted">Memeriksa sesi pengguna…</p>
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
  if (user?.roles?.includes('GURU_MAPEL')) return '/teacher';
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
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['GURU_MAPEL']} />}>
        <Route path="/teacher" element={<TeacherPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WALI_KELAS']} />}>
        <Route path="/homeroom" element={<HomeroomPage />} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
