import { Loader2 } from 'lucide-react';

export function Spinner({ size = 24, className = '' }: { size?: number; className?: string }) {
  return <Loader2 style={{ width: size, height: size }} className={`animate-spin text-violet-400 ${className}`} />;
}

export function PageLoader({ label = 'A carregar…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-400">
      <Spinner size={30} />
      <p className="text-sm">{label}</p>
    </div>
  );
}
