import { Suspense, lazy, useState } from 'react';
import ErrorBoundary from './components/common/ErrorBoundary';
import ToastContainer from './components/common/ToastContainer';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import StudentAuditModal from './components/students/StudentAuditModal';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { useApp } from './context/useApp';
import AttendancePage from './pages/AttendancePage';
import CompetitionsPage from './pages/CompetitionsPage';
import LessonsPage from './pages/LessonsPage';
import LoginPage from './pages/LoginPage';
import PointsPage from './pages/PointsPage';
import SettingsPage from './pages/SettingsPage';

// Lazy-load heavy modules to keep initial mobile load fast
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AgendaPage = lazy(() => import('./pages/AgendaPage'));
const SchoolsStudentsPage = lazy(() => import('./pages/SchoolsStudentsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));

function PageFallback() {
  return (
    <div className="flex items-center justify-center py-20 text-sm font-medium text-slate-400">
      Carregando módulo...
    </div>
  );
}

function AppShell() {
  const { session, activePage } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!session) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'agenda':
        return <AgendaPage />;
      case 'schools':
        return <SchoolsStudentsPage />;
      case 'attendance':
        return <AttendancePage />;
      case 'points':
        return <PointsPage />;
      case 'competitions':
        return <CompetitionsPage />;
      case 'lessons':
        return <LessonsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
        </main>
      </div>

      <StudentAuditModal />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
