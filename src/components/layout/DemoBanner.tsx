import { FlaskConical } from 'lucide-react';
import { appMode } from '../../services/api';

export default function DemoBanner() {
  if (appMode() !== 'demo') return null;
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.07] px-4 py-3 text-xs leading-relaxed text-amber-200/90">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p>
        <span className="font-semibold">Modo demonstração.</span> Os dados ficam apenas neste navegador e são
        fictícios. Configure o Supabase para utilizar dados reais.
      </p>
    </div>
  );
}
