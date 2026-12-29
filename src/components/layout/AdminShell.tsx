import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Briefcase,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import clsx from 'clsx';
import Logo from '../ui/Logo';
import ConfirmDialog from '../ui/ConfirmDialog';
import DemoBanner from './DemoBanner';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../lib/format';

const adminNav = [
  { to: '/admin', label: 'Painel', icon: LayoutDashboard, end: true },
  { to: '/admin/utilizadores', label: 'Utilizadores', icon: Users },
  { to: '/admin/depositos', label: 'Depósitos', icon: ArrowDownCircle },
  { to: '/admin/levantamentos', label: 'Levantamentos', icon: ArrowUpCircle },
  { to: '/admin/planos', label: 'Planos', icon: TrendingUp },
  { to: '/admin/investimentos', label: 'Investimentos', icon: Briefcase },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!user) return null;

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-void-800/70 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Logo size={40} />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-200">
            <ShieldCheck className="h-3 w-3" />
            Administração
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-4">
          <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Gestão
          </p>
          <ul className="space-y-1">
            {adminNav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => clsx('nav-item', isActive && 'nav-item-active')}
                >
                  <item.icon className="h-[18px] w-[18px]" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="nav-item mt-6 w-full text-violet-200"
          >
            <ArrowUpCircle className="h-[18px] w-[18px] rotate-90" />
            Voltar à plataforma
          </button>
        </nav>
        <div className="border-t border-white/[0.06] p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.fullName}</p>
              <p className="text-[11px] text-slate-500">Administrador</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/[0.06] hover:text-rose-300"
              aria-label="Terminar sessão"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void-900/85 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Logo size={32} />
            <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-200">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300"
            >
              Plataforma
            </button>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="rounded-lg p-2 text-slate-400"
              aria-label="Terminar sessão"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2">
          {adminNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition',
                  isActive
                    ? 'bg-violet-500/[0.14] text-white'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-white',
                )
              }
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </header>

      <main className="px-4 pb-16 pt-5 sm:px-6 lg:ml-[264px] lg:px-10 lg:pb-12 lg:pt-8">
        <DemoBanner />
        {children}
      </main>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title="Terminar sessão"
        description="Tem a certeza de que pretende terminar a sessão administrativa?"
        confirmLabel="Terminar sessão"
        tone="danger"
        onConfirm={async () => {
          await signOut();
          navigate('/entrar');
        }}
      />
    </div>
  );
}
