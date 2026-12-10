import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ImportStudentsModal } from './components/ImportStudentsModal';
import { Layout } from './components/Layout';
import { ToastProvider, useToast } from './components/Toast';
import {
  db,
  DEFAULT_SETTINGS,
  ensureDefaultSettings,
  importStudentsBulk,
  updateSettings,
} from './db/database';
import { AttendancePage } from './pages/AttendancePage';
import { DashboardPage } from './pages/DashboardPage';
import { MonthlyReportPage } from './pages/MonthlyReportPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudentsPage } from './pages/StudentsPage';
import type { PageRoute } from './types/models';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PATH_TO_ROUTE: Record<string, PageRoute> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/absensi': 'absensi',
  '/siswa': 'siswa',
  '/laporan': 'laporan',
  '/pengaturan': 'pengaturan',
};

const ROUTE_TO_PATH: Record<PageRoute, string> = {
  dashboard: '/',
  absensi: '/absensi',
  siswa: '/siswa',
  laporan: '/laporan',
  pengaturan: '/pengaturan',
};

function getInitialRoute(): PageRoute {
  if (typeof window === 'undefined') return 'dashboard';
  const path = window.location.pathname.toLowerCase();
  return PATH_TO_ROUTE[path] ?? 'dashboard';
}

function HadirinShell() {
  const { showToast } = useToast();
  const [route, setRoute] = useState<PageRoute>(getInitialRoute);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    void ensureDefaultSettings();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const settingsRecord = useLiveQuery(() => db.settings.get('default'), []);
  const students = useLiveQuery(() => db.students.orderBy('orderNumber').toArray(), []) ?? [];
  const attendance = useLiveQuery(() => db.attendance.toArray(), []) ?? [];
  const activityLogs = useLiveQuery(() => db.activityLogs.toArray(), []) ?? [];

  const settings = settingsRecord ?? DEFAULT_SETTINGS;

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const handleNavigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    const nextPath = ROUTE_TO_PATH[nextRoute];
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    void updateSettings({ theme: nextTheme });
  };

  const handleConfirmImport = async (names: string[], mode: 'append' | 'replace') => {
    const created = await importStudentsBulk(names, mode);
    showToast(`${created.length} data siswa berhasil disimpan.`);
  };

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('HADIRIN sedang dipasang ke perangkat Anda.');
    }
    setDeferredPrompt(null);
  };

  const existingStudentNames = useMemo(() => students.map((s) => s.name), [students]);

  return (
    <Layout
      activeRoute={route}
      onNavigate={handleNavigate}
      settings={settings}
      onToggleTheme={handleToggleTheme}
    >
      {route === 'dashboard' && (
        <DashboardPage
          settings={settings}
          students={students}
          attendance={attendance}
          activityLogs={activityLogs}
          onNavigate={handleNavigate}
          onOpenImportModal={() => setImportModalOpen(true)}
        />
      )}

      {route === 'absensi' && (
        <AttendancePage
          settings={settings}
          students={students}
          attendance={attendance}
          onNavigate={handleNavigate}
        />
      )}

      {route === 'siswa' && (
        <StudentsPage
          students={students}
          onOpenImportModal={() => setImportModalOpen(true)}
        />
      )}

      {route === 'laporan' && (
        <MonthlyReportPage
          settings={settings}
          students={students}
          attendance={attendance}
        />
      )}

      {route === 'pengaturan' && (
        <SettingsPage
          settings={settings}
          studentCount={students.length}
          attendanceCount={attendance.length}
          canInstallPwa={Boolean(deferredPrompt)}
          onInstallPwa={() => void handleInstallPwa()}
        />
      )}

      <ImportStudentsModal
        open={importModalOpen}
        existingNames={existingStudentNames}
        onClose={() => setImportModalOpen(false)}
        onConfirmImport={handleConfirmImport}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <HadirinShell />
    </ToastProvider>
  );
}
