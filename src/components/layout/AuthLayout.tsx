import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import Logo from '../ui/Logo';
import { appMode } from '../../services/api';

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-white/[0.05] bg-void-800/60 p-10 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute -left-32 top-[-10%] h-[520px] w-[520px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.55), transparent 65%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-40 -right-20 h-[460px] w-[460px] rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(217,70,239,0.5), transparent 65%)' }}
        />
        <div className="relative">
          <Logo size={42} subtitle />
        </div>
        <div className="relative max-w-md">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/[0.08] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-200">
            <Sparkles className="h-3.5 w-3.5" />
            Feito para Angola
          </div>
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-white">
            O seu capital, com <span className="gradient-text">clareza e segurança</span>.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Depósitos, investimentos e controlo financeiro numa plataforma pensada para o mercado angolano,
            em Kwanza e com confirmação humana de cada operação.
          </p>
          <ul className="mt-7 space-y-3.5">
            {[
              'Confirmação administrativa de depósitos e levantamentos',
              'Comprovativos guardados em armazenamento privado',
              'Histórico completo e auditável de todas as operações',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
                  <ShieldCheck className="h-3 w-3 text-emerald-300" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center justify-between text-xs text-slate-600">
          <span>© 2026 KAPITAL · Angola</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Operacional em Kz
          </span>
        </div>
      </aside>

      <main className="relative flex min-h-dvh flex-col px-5 py-8 sm:px-10">
        <div className="mb-8 flex items-center justify-between lg:hidden">
          <Logo size={36} />
          {appMode() === 'demo' && (
            <span className="badge border-amber-500/25 bg-amber-500/10 text-amber-200">Demonstração</span>
          )}
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center">
          <div className="mb-7">
            <h1 className="font-display text-[28px] font-semibold tracking-tight text-white">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
          </div>
          {children}
          {footer && <div className="mt-7">{footer}</div>}
        </div>
        <div className="mt-10 flex items-center justify-between text-xs text-slate-600 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-1 transition hover:text-slate-300">
            Voltar ao início
            <ArrowRight className="h-3 w-3" />
          </Link>
          <span>KAPITAL · Kz</span>
        </div>
      </main>
    </div>
  );
}
