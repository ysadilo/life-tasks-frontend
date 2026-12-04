import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from './components/layout';
import { RequireAuth } from './auth/RequireAuth';
import { AuthLandingPage } from './pages/Auth';
import Backlog from './pages/Backlog';
import Today from './pages/Today';
import Triage from './pages/Triage';
import Search from './pages/Search';
import CalendarPage from './pages/Calendar';
import Dashboard from './pages/Dashboard';
import Settings, { AgentsPage, BoardsPage, DeleteAccountPage, LifeAreasPage } from './pages/Settings';
import InvitePage from './pages/Invite';
import AgentConnectPage from './pages/AgentConnect';

export default function App() {
  const { t } = useTranslation();

  useEffect(() => {
    document.title = t('app.title');
  }, [t]);

  return (
    <Routes>
      <Route path="/sign-in" element={<AuthLandingPage mode="login" />} />
      <Route path="/sign-up" element={<AuthLandingPage mode="signup" />} />
      <Route element={<RequireAuth />}>
        <Route path="/join/:code" element={<InvitePage />} />
        <Route path="/agents/connect" element={<AgentConnectPage />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<Today />} />
          <Route path="/triage" element={<Triage />} />
          <Route path="/backlog" element={<Backlog />} />
          <Route path="/search" element={<Search />} />
          <Route path="/calendar" element={<Navigate to="/calendar/week" replace />} />
          <Route path="/calendar/:view" element={<CalendarPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/agents" element={<AgentsPage />} />
          <Route path="/settings/life-areas" element={<LifeAreasPage />} />
          <Route path="/settings/boards" element={<BoardsPage />} />
          <Route path="/settings/delete-account" element={<DeleteAccountPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
