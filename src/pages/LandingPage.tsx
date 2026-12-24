import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Fingerprint,
  Layers,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import Logo from '../components/ui/Logo';

const steps = [
  {
    title: 'Crie a sua conta',
    text: 'Registe-se com o seu número de telefone angolano e proteja a conta com uma palavra-passe forte.',
    icon: Users,
  },
  {
    title: 'Deposite em Kz',
    text: 'Escolha Multicaixa Express ou PayPay, envie o valor e anexe o comprovativo.',
    icon: Wallet,
  },
  {
    title: 'Invista com clareza',
    text: 'Consulte os planos disponíveis, condições e prazos antes de confirmar qualquer investimento.',
    icon: Layers,
  },
  {
    title: 'Acompanhe tudo',
    text: 'Histórico, equipa, saldos e pedidos em tempo real, com confirmação administrativa.',
    icon: ShieldCheck,
  },
];

const plans = [
  { name: 'Plano 1', amount: 5_000 },
  { name: 'Plano 2', amount: 8_000 },
  { name: 'Plano 3', amount: 50_000 },
  { name: 'Plano 4', amount: 100_000 },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      {/* Background accents */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] overflow-hidden">
        <div className="absolute left-1/2 top-[-320px] h-[620px] w-[900px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[140px]" />
        <div className="absolute right-[-180px] top-[120px] h-[420px] w-[420px] rounded-full bg-fuchsia-500/15 blur-[120px]" />
      </div>

      <header className="sticky top-0 z-50 border-b border-white/[0.05] bg-void-900/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Logo size={38} />
          <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <a href="#como-funciona" className="transition hover:text-white">Como funciona</a>
            <a href="#metodos" className="transition hover:text-white">Métodos</a>
            <a href="#planos" className="transition hover:text-white">Planos</a>
            <a href="#seguranca" className="transition hover:text-white">Segurança</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/entrar"
              className="hidden rounded-xl px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white sm:inline-flex"
            >
              Entrar
            </Link>
            <Link
              to="/registar"
              className="btn-primary px-4 py-2.5 text-sm"
            >
              Criar conta
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="animate-fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/[0.08] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">
              <Sparkles className="h-3.5 w-3.5" />
              Angola · Kwanza · Confiança
            </div>
            <h1 className="font-display text-[42px] font-semibold leading-[1.05] tracking-tight text-white sm:text-[58px] lg:text-[64px]">
              O seu capital,
              <br />
              <span className="gradient-text">organizado com segurança.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              A KAPITAL reúne depósitos, investimentos, levantamentos e gestão de equipa numa única
              plataforma. Concebida para Angola, operada em Kwanza e desenhada para proteger cada operação.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/registar" className="btn-primary px-7 py-3.5 text-[15px]">
                Abrir conta gratuita
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#planos"
                className="btn-secondary px-7 py-3.5 text-[15px]"
              >
                Ver planos
              </a>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs text-slate-500">
              {['Sem dados de cartão', 'Confirmação humana', 'Histórico auditável'].map((item) => (
                <span key={item} className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Visual */}
          <div className="relative animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="absolute -inset-8 rounded-[40px] bg-violet-600/10 blur-3xl" />
            <div className="relative rounded-3xl border border-white/10 bg-gradient-to-b from-void-700 to-void-800 p-2 shadow-2xl">
              <div className="rounded-[22px] border border-white/[0.06] bg-void-800/80 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Conta KAPITAL</p>
                    <p className="mt-1 text-sm font-medium text-white">Carteira principal</p>
                  </div>
                  <Logo size={36} showWord={false} />
                </div>
                <div className="mt-6 rounded-2xl bg-brand-gradient p-5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/70">Moeda da conta</p>
                  <div className="mt-1 flex items-end justify-between">
                    <p className="font-display text-3xl font-semibold text-white">Kwanza</p>
                    <p className="font-display text-xl font-semibold text-white/90">Kz</p>
                  </div>
                  <div className="mt-6 flex items-center justify-between text-white/80">
                    <span className="text-[11px] tracking-widest">KAPITAL · ANGOLA</span>
                    <Fingerprint className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { label: 'Depósitos', icon: ArrowUpRight, tone: 'text-emerald-300' },
                    { label: 'Investimentos', icon: Layers, tone: 'text-violet-300' },
                    { label: 'Levantamentos', icon: ArrowRight, tone: 'text-fuchsia-300' },
                    { label: 'Segurança', icon: ShieldCheck, tone: 'text-cyan-300' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                      <item.icon className={`h-4 w-4 ${item.tone}`} />
                      <p className="mt-2 text-xs font-medium text-slate-300">{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-500/15 bg-emerald-500/[0.05] px-4 py-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15">
                    <BadgeCheck className="h-4 w-4 text-emerald-300" />
                  </span>
                  <p className="text-xs text-slate-300">
                    Confirmação administrativa em cada operação financeira
                  </p>
                </div>
              </div>
            </div>
            <div className="absolute -right-4 bottom-24 hidden rounded-2xl border border-violet-500/30 bg-void-700/90 px-4 py-3 shadow-glow sm:block">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Operação</p>
              <p className="mt-0.5 text-sm font-semibold text-emerald-300">Depósito verificado</p>
            </div>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.05] md:grid-cols-4">
          {[
            { value: 'Kz', label: 'Moeda operacional' },
            { value: '4', label: 'Planos configuráveis' },
            { value: '2', label: 'Métodos de pagamento activos' },
            { value: '100%', label: 'Confirmação humana de depósitos' },
          ].map((stat) => (
            <div key={stat.label} className="bg-void-800/90 px-6 py-6">
              <p className="font-display text-2xl font-semibold text-white">{stat.value}</p>
              <p className="mt-1 text-xs text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Methods */}
      <section id="metodos" className="border-y border-white/[0.05] bg-white/[0.015] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300">Pagamentos</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Feito para o dia a dia em Angola
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
              Depósitos confirmados por comprovativo e validação administrativa. Métodos adicionais são
              activados assim que os dados são configurados.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: 'Multicaixa Express', detail: '922 343 453', active: true, icon: Smartphone },
              { name: 'PayPay', detail: '958 747 761', active: true, icon: Wallet },
              { name: 'Unitel Money', detail: 'Aguarda configuração', active: false, icon: Smartphone },
              { name: 'IBAN', detail: 'Aguarda configuração', active: false, icon: LockKeyhole },
            ].map((method) => (
              <div
                key={method.name}
                className={`card p-5 ${method.active ? 'card-hover' : 'opacity-60'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/[0.08] text-violet-200">
                    <method.icon className="h-5 w-5" />
                  </span>
                  <span className={`badge ${method.active ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300' : 'border-white/10 bg-white/[0.04] text-slate-400'}`}>
                    {method.active ? 'Activo' : 'Em breve'}
                  </span>
                </div>
                <p className="mt-4 font-medium text-white">{method.name}</p>
                <p className="mt-1 font-mono text-xs text-slate-500">{method.detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
            Um comprovativo enviado pelo utilizador nunca confirma automaticamente um pagamento. A
            confirmação depende da análise administrativa.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="como-funciona" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300">Como funciona</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Quatro passos, sem complicações
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="card card-hover p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gradient text-white">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-display text-sm font-semibold text-slate-600">0{index + 1}</span>
              </div>
              <h3 className="mt-5 text-base font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Plans */}
      <section id="planos" className="border-y border-white/[0.05] bg-white/[0.015] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300">Planos</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Valores de entrada definidos pela KAPITAL
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Os planos são configurados e activados pela administração. Condições, prazos e eventuais
                rendimentos são apresentados antes de qualquer investimento.
              </p>
            </div>
            <Link to="/registar" className="btn-secondary shrink-0 px-5 py-3 text-sm">
              Criar conta
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan, index) => (
              <div key={plan.name} className={`card relative p-6 ${index === 1 ? 'border-violet-500/30 shadow-glow-sm' : 'card-hover'}`}>
                {index === 1 && (
                  <span className="absolute -top-3 left-5 rounded-full bg-brand-gradient px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                    Destaque
                  </span>
                )}
                <p className="text-sm font-medium text-slate-300">{plan.name}</p>
                <p className="mt-3 font-display text-3xl font-semibold text-white">
                  {plan.amount.toLocaleString('pt-PT')} <span className="text-base font-normal text-slate-500">Kz</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">Valor de entrada</p>
                <ul className="mt-5 space-y-2.5">
                  {['Prazo e condições configuráveis', 'Activação controlada pela administração'].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-slate-400">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 rounded-lg bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                  Nenhum rendimento é garantido. Consulte as condições na plataforma.
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="seguranca" className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300">Segurança</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Cada operação, registada e verificada
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
              A KAPITAL separa claramente o que o utilizador pode fazer do que apenas o servidor pode
              autorizar. Saldos, aprovações e auditorias não dependem de dados enviados pelo navegador.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {['Row Level Security', 'Funções atómicas', 'Storage privado', 'Auditoria'].map((tag) => (
                <span key={tag} className="badge border-white/10 bg-white/[0.04] text-slate-300">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            {[
              {
                icon: LockKeyhole,
                title: 'Comprovativos privados',
                text: 'Cada comprovativo é guardado num bucket privado e só é acessível ao titular e à administração.',
              },
              {
                icon: ShieldCheck,
                title: 'Aprovação no servidor',
                text: 'Depósitos e levantamentos só alteram saldos através de funções verificadas com privilégios controlados.',
              },
              {
                icon: Layers,
                title: 'Auditoria completa',
                text: 'Todas as alterações financeiras e administrativas geram registos consultáveis.',
              },
            ].map((item) => (
              <div key={item.title} className="card p-5">
                <div className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/[0.08] text-violet-300">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.text}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-700/30 via-void-700 to-void-800 px-6 py-14 text-center sm:px-14">
          <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[560px] -translate-x-1/2 rounded-full bg-violet-500/30 blur-[100px]" />
          <div className="relative">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Comece a organizar o seu capital hoje
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Crie a sua conta KAPITAL, explore os planos disponíveis e acompanhe cada operação com
              transparência.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/registar" className="btn-primary px-7 py-3.5">
                Criar conta gratuita
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/entrar" className="btn-ghost px-7 py-3.5">
                Já tenho conta
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-500">
              Investimentos envolvem riscos. Nenhum rendimento é garantido.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.05] bg-void-900/70">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
            <div>
              <Logo size={36} />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
                Plataforma financeira para Angola. Depósitos, investimentos e gestão de equipa em Kwanza.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Plataforma</p>
                <ul className="space-y-2 text-slate-400">
                  <li><a href="#como-funciona" className="transition hover:text-white">Como funciona</a></li>
                  <li><a href="#planos" className="transition hover:text-white">Planos</a></li>
                  <li><Link to="/entrar" className="transition hover:text-white">Entrar</Link></li>
                </ul>
              </div>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Suporte</p>
                <ul className="space-y-2 text-slate-400">
                  <li>Canal oficial a configurar</li>
                  <li>Segurança e privacidade</li>
                </ul>
              </div>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Legal</p>
                <ul className="space-y-2 text-slate-400">
                  <li>Termos de utilização</li>
                  <li>Política de privacidade</li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/[0.05] pt-6 text-xs text-slate-600 sm:flex-row">
            <p>© 2026 KAPITAL. Todos os direitos reservados.</p>
            <p className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Plataforma operacional em Kwanza (Kz)
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
