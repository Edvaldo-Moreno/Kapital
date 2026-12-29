import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import GuestRoute from './components/layout/GuestRoute';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import AdminShell from './components/layout/AdminShell';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import RecoverPage from './pages/auth/RecoverPage';
import DashboardPage from './pages/DashboardPage';
import DepositsPage from './pages/DepositsPage';
import NewDepositPage from './pages/NewDepositPage';
import WithdrawalsPage from './pages/WithdrawalsPage';
import InvestmentsPage from './pages/InvestmentsPage';
import TeamPage from './pages/TeamPage';
import ProfilePage from './pages/ProfilePage';
import HistoryPage from './pages/HistoryPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminDepositsPage from './pages/admin/AdminDepositsPage';
import AdminWithdrawalsPage from './pages/admin/AdminWithdrawalsPage';
import AdminPlansPage from './pages/admin/AdminPlansPage';
import AdminInvestmentsPage from './pages/admin/AdminInvestmentsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            <Route element={<GuestRoute />}>
              <Route path="/entrar" element={<LoginPage />} />
              <Route path="/registar" element={<RegisterPage />} />
              <Route path="/recuperar" element={<RecoverPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route
                path="/app"
                element={
                  <AppShell>
                    <DashboardPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/depositos"
                element={
                  <AppShell>
                    <DepositsPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/depositos/novo"
                element={
                  <AppShell>
                    <NewDepositPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/levantamentos"
                element={
                  <AppShell>
                    <WithdrawalsPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/investir"
                element={
                  <AppShell>
                    <InvestmentsPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/equipa"
                element={
                  <AppShell>
                    <TeamPage />
                  </AppShell>
                }
              />
              <Route
                path="/app/perfil"
                element={
                  <AppShell>
                    <ProfilePage />
                  </AppShell>
                }
              />
              <Route
                path="/app/historico"
                element={
                  <AppShell>
                    <HistoryPage />
                  </AppShell>
                }
              />
            </Route>

            <Route element={<ProtectedRoute adminOnly />}>
              <Route
                path="/admin"
                element={
                  <AdminShell>
                    <AdminDashboardPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/utilizadores"
                element={
                  <AdminShell>
                    <AdminUsersPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/depositos"
                element={
                  <AdminShell>
                    <AdminDepositsPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/levantamentos"
                element={
                  <AdminShell>
                    <AdminWithdrawalsPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/planos"
                element={
                  <AdminShell>
                    <AdminPlansPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/investimentos"
                element={
                  <AdminShell>
                    <AdminInvestmentsPage />
                  </AdminShell>
                }
              />
              <Route
                path="/admin/configuracoes"
                element={
                  <AdminShell>
                    <AdminSettingsPage />
                  </AdminShell>
                }
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
