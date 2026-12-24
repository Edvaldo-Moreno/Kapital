import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Users,
} from 'lucide-react';
import clsx from 'clsx';
import Logo from '../ui/Logo';
import ConfirmDialog from '../ui/ConfirmDialog';
import DemoBanner from './DemoBanner';
import { useAuth } from '../../context/AuthContext';
import { getApi } from '../../services/api';
import type { PlatformSettings } from '../../lib/types';
import { initials, formatPhone } from '../../lib/format';

const mainNav = [
  { to: '/app', label: 'Início', icon: LayoutDashboard, end: true },
  { to: '/app/investir', label: 'Investir', icon: TrendingUp },
  { to: '/app/depositos', label: 'Depósitos', icon: ArrowDownCircle },
  { to: '/app/levantamentos', label: 'Levantamentos', icon: ArrowUpCircle },
  { to: '/app/equipa', label: 'Equipa', icon: Users },
  { to: '/app/historico', label: 'Histórico', icon: History },
  { to: '/app/perfil', label: 'Perfil', icon: UserRound },
];

const bottomNav = [
  { to: '/app', label: 'Início', icon: LayoutDashboard, end: true },
  { to: '/app/investir', label: 'Investir', icon: TrendingUp },
  { to: '/app/depositos', label: 'Depositar', icon: ArrowDownCircle },
  { to: '/app/equipa', label: 'Equipa', icon: Users },
  { to: '/app/perfil', label: 'Perfil', icon: UserRound },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [maintenance, setMaintenance] = useState<PlatformSettings | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const api = await getApi();
        const settings = await api.settings();
        if (active && settings.maintenance) setMaintenance(settings);
      } catch {
        /* modo de manutenção é apenas informativo */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/[0.06] bg-void-800/70 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Logo size={40} subtitle />
        </div>
        <nav className="flex-1 overflow-y-auto px-4">
          <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Menu principal
          </p>
          <ul className="space-y-1">
            {mainNav.map((item) => (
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
          {user.role === 'admin' && (
            <NavLink to="/admin" className="nav-item mt-6 border border-violet-500/20 bg-violet-500/[0.06]">
              <ShieldCheck className="h-[18px] w-[18px] text-violet-300" />
              Painel administrativo
            </NavLink>
          )}
        </nav>
        <div className="border-t border-white/[0.06] p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.fullName}</p>
              <p className="truncate text-[11px] text-slate-500">{formatPhone(user.phone)}</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/[0.06] hover:text-rose-300"
              aria-label="Terminar sessão"
              title="Terminar sessão"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-center text-[10px] text-slate-600">KAPITAL · Angola · 2026</p>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-void-900/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Logo size={34} />
        <button
          type="button"
          onClick={() => navigate('/app/perfil')}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-[10px] font-bold text-white">
            {initials(user.fullName)}
          </span>
          <span className="max-w-[90px] truncate text-xs text-slate-300">{user.fullName.split(' ')[0]}</span>
        </button>
      </header>

      <main className="px-4 pb-32 pt-5 sm:px-6 lg:ml-[264px] lg:px-10 lg:pb-12 lg:pt-8">
        <DemoBanner />
        {maintenance && (
          <div className="mb-5 rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3 text-xs leading-relaxed text-amber-200">
            <span className="font-semibold">Plataforma em manutenção. </span>
            {maintenance.maintenanceMessage || 'Algumas operações podem estar temporariamente indisponíveis.'}
          </div>
        )}
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-void-800/95 backdrop-blur-xl lg:hidden safe-bottom">
        <ul className="mx-auto flex max-w-lg items-center justify-between px-2 pt-1.5">
          {bottomNav.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  clsx(
                    'flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-medium transition-colors',
                    isActive ? 'text-white' : 'text-slate-500',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={clsx(
                        'flex h-8 w-8 items-center justify-center rounded-xl transition-all',
                        isActive ? 'bg-brand-gradient shadow-glow-sm' : 'bg-transparent',
                      )}
                    >
                      <item.icon className="h-[18px] w-[18px]" />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title="Terminar sessão"
        description="Tem a certeza de que pretende terminar a sessão nesta conta?"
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
