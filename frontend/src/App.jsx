import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { api } from './api.js';
import AppShell from './components/AppShell.jsx';
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const PortalLandingPage = lazy(() => import('./pages/PortalLandingPage.jsx'));
const RoleAccessPage = lazy(() => import('./pages/RoleAccessPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const OperatorDapodikPage = lazy(() => import('./pages/OperatorDapodikPage.jsx'));
const TeacherPage = lazy(() => import('./pages/TeacherPage.jsx'));
const TeachingSchedulePage = lazy(() => import('./pages/TeachingSchedulePage.jsx'));
const TeacherAttendanceJournalPage = lazy(() => import('./pages/TeacherAttendanceJournalPage.jsx'));
const TeacherLearningMaterialsPage = lazy(() => import('./pages/TeacherLearningMaterialsPage.jsx'));
const OverviewPage = lazy(() => import('./pages/OverviewPage.jsx'));
const HomeroomModulePage = lazy(() => import('./pages/HomeroomModulePage.jsx'));
const HomeroomCompletenessPage = lazy(() => import('./pages/HomeroomCompletenessPage.jsx'));
const HomeroomPrintPage = lazy(() => import('./pages/HomeroomPrintPage.jsx'));
const HomeroomPKLPage = lazy(() => import('./pages/HomeroomPKLPage.jsx'));
const StaffTUPage = lazy(() => import('./pages/StaffTUPage.jsx'));
const KepalaTUPage = lazy(() => import('./pages/KepalaTUPage.jsx'));
const BendaharaPage = lazy(() => import('./pages/BendaharaPage.jsx'));
const KepalaSekolahPage = lazy(() => import('./pages/KepalaSekolahPage.jsx'));
const WakaKurikulumPage = lazy(() => import('./pages/WakaKurikulumPage.jsx'));
const WakaKesiswaanPage = lazy(() => import('./pages/WakaKesiswaanPage.jsx'));
const WakaHumastriPage = lazy(() => import('./pages/WakaHumastriPage.jsx'));
const BengkelLabPage = lazy(() => import('./pages/BengkelLabPage.jsx'));
const GuruBKPage = lazy(() => import('./pages/GuruBKPage.jsx'));
const StudentPortalPreviewPage = lazy(() => import('./pages/StudentPortalPreviewPage.jsx'));
const DigitalAttendancePreviewPage = lazy(() => import('./pages/DigitalAttendancePreviewPage.jsx'));
const EmployeeAttendancePage = lazy(() => import('./pages/EmployeeAttendancePage.jsx'));
const StudentAttendanceQrPage = lazy(() => import('./pages/StudentAttendanceQrPage.jsx'));
const AttendanceMonitoringPage = lazy(() => import('./pages/AttendanceMonitoringPage.jsx'));

function SchoolFavicon() {
  useEffect(() => {
    let active = true;

    api.getLoginSettings().then((settings) => {
      const logoSource = String(settings?.schoolLogoDataUrl || '');
      if (!active || !logoSource.startsWith('data:image/')) return;

      const image = new Image();
      image.onload = () => {
        if (!active) return;
        try {
          const size = 64;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const context = canvas.getContext('2d');
          if (!context) return;

          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, size, size);
          const scale = Math.min(56 / image.width, 56 / image.height);
          const width = image.width * scale;
          const height = image.height * scale;
          context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

          const faviconUrl = canvas.toDataURL('image/png');
          document.querySelectorAll('link[rel~="icon"]').forEach((link) => {
            link.href = faviconUrl;
            link.type = 'image/png';
            link.sizes = '64x64';
          });
          let iconLink = document.getElementById('app-favicon');
          if (!iconLink) {
            iconLink = document.createElement('link');
            iconLink.id = 'app-favicon';
            iconLink.rel = 'icon';
            document.head.appendChild(iconLink);
          }
          iconLink.href = faviconUrl;
          iconLink.type = 'image/png';
          iconLink.sizes = '64x64';
        } catch {
          // Jika browser tidak mendukung konversi canvas, favicon bawaan tetap dipakai.
        }
      };
      image.src = logoSource;
    }).catch(() => {
      // Favicon bawaan tetap tersedia jika pengaturan publik belum dapat dimuat.
    });

    return () => { active = false; };
  }, []);

  return null;
}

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

function ProtectedLayout({ roles, denyAdmin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  const rawUserRoles = Array.isArray(user?.roles) ? user.roles : [];
  const userRoles = rawUserRoles.map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role);
  if ((denyAdmin && userRoles.includes('ADMIN')) || !roles.some((role) => userRoles.includes(role))) return <Navigate to={defaultPath(user)} replace />;
  return <AppShell />;
}

function defaultPath(user) {
  const rawRoles = Array.isArray(user?.roles) ? user.roles : [];
  const roles = rawRoles.map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role);
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.length === 1 && roles.includes('SISWA')) return '/siswa';
  if (roles.length) return '/dashboard';
  return '/role-access';
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return <Navigate to={user ? defaultPath(user) : '/login'} replace />;
}

export default function App() {
  return (
    <>
    <SchoolFavicon />
    <Suspense fallback={<LoadingScreen/>}>
    <Routes>
      <Route path="/" element={<PortalLandingPage />} />
      <Route path="/login" element={<PortalLandingPage />} />
      <Route path="/role-access" element={<RoleAccessPage />} />
      <Route element={<ProtectedLayout roles={['KEPALA_TU', 'ADMIN']} />}>
        <Route path="/kepala-tu" element={<KepalaTUPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['STAF_TU', 'ADMIN']} />}>
        <Route path="/tu" element={<StaffTUPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['BENDAHARA', 'ADMIN']} />}>
        <Route path="/bendahara" element={<BendaharaPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['KEPALA_SEKOLAH', 'ADMIN']} />}>
        <Route path="/kepala-sekolah" element={<KepalaSekolahPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WAKA_KURIKULUM', 'ADMIN']} />}>
        <Route path="/waka-kurikulum" element={<WakaKurikulumPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WAKA_KESISWAAN', 'ADMIN']} />}>
        <Route path="/waka-kesiswaan" element={<WakaKesiswaanPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL', 'ADMIN']} />}>
        <Route path="/waka-humastri" element={<WakaHumastriPage />} />
        <Route path="/waka-humastri/mitra" element={<WakaHumastriPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['KAPROG', 'ADMIN']} />}>
        <Route path="/kaprog/bengkel-lab" element={<BengkelLabPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['GURU_BK', 'ADMIN']} />}>
        <Route path="/guru-bk" element={<GuruBKPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/preview-siswa" element={<StudentPortalPreviewPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['SISWA', 'ADMIN']} />}>
        <Route path="/siswa" element={<StudentPortalPreviewPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA']} /, denyAdmin>}>
        <Route path="/presensi-online" element={<EmployeeAttendancePage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN']} /, denyAdmin>}>
        <Route path="/presensi-siswa-piket" element={<StudentAttendanceQrPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/preview-presensi" element={<DigitalAttendancePreviewPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['STAF_TU', 'KEPALA_TU', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'WALI_KELAS']} /, denyAdmin>}>
        <Route path="/presensi-monitoring" element={<AttendanceMonitoringPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['ADMIN']} />}>
        <Route path="/operator-dapodik" element={<OperatorDapodikPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA']} />}>
        <Route path="/dashboard" element={<OverviewPage />} />
      </Route>
      <Route element={<ProtectedLayout roles={['GURU_MAPEL']} />}>
        <Route path="/teacher" element={<TeacherPage />} />
        <Route path="/teacher/schedule" element={<TeachingSchedulePage />} />
        <Route path="/teacher/attendance-journal" element={<TeacherAttendanceJournalPage />} />
        <Route path="/teacher/learning" element={<TeacherLearningMaterialsPage />} />
        <Route path="/teacher/overview" element={<Navigate to="/dashboard" replace />} />
      </Route>
      <Route element={<ProtectedLayout roles={['WALI_KELAS']} />}>
        <Route path="/homeroom" element={<Navigate to="/homeroom/attendance" replace />} />
        <Route path="/homeroom/completeness" element={<HomeroomCompletenessPage />} />
        <Route path="/homeroom/schedule" element={<TeachingSchedulePage />} />
        <Route path="/homeroom/attendance" element={<HomeroomModulePage section="absensi" />} />
        <Route path="/homeroom/kokurikuler" element={<HomeroomModulePage section="p5" />} />
        <Route path="/homeroom/extracurricular" element={<HomeroomModulePage section="ekskul" />} />
        <Route path="/homeroom/notes" element={<HomeroomModulePage section="catatan" />} />
        <Route path="/homeroom/pkl" element={<HomeroomPKLPage />} />
        <Route path="/homeroom/print" element={<HomeroomPrintPage />} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
    </Suspense>
    </>
  );
}
