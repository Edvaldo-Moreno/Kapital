import { Link } from 'react-router-dom';
import { Compass, ArrowLeft } from 'lucide-react';
import Logo from '../components/ui/Logo';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Logo size={44} className="mb-10" />
      <div className="pointer-events-none absolute h-96 w-96 rounded-full bg-violet-600/15 blur-3xl" />
      <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/25 bg-violet-500/[0.08] text-violet-300">
        <Compass className="h-7 w-7" />
      </span>
      <h1 className="relative mt-6 font-display text-4xl font-semibold text-white">404</h1>
      <p className="relative mt-2 text-sm text-slate-400">A página que procura não existe ou foi movida.</p>
      <Link to="/" className="btn-primary relative mt-7 px-6 py-3 text-sm">
        <ArrowLeft className="h-4 w-4" />
        Voltar ao início
      </Link>
    </div>
  );
}
