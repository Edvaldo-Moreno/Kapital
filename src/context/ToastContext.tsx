import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastApi {
  push: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type: ToastType, title: string, message?: string) => {
      counter.current += 1;
      const id = counter.current;
      setToasts((current) => [...current.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => remove(id), 5000);
    },
    [remove],
  );

  const api = useMemo<ToastApi>(
    () => ({
      push,
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 top-3 z-[200] flex flex-col items-center gap-2 px-4 sm:right-6 sm:left-auto sm:items-end">
            {toasts.map((toast) => {
              const Icon =
                toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? XCircle : Info;
              const tone =
                toast.type === 'success'
                  ? 'border-emerald-500/30 text-emerald-300'
                  : toast.type === 'error'
                    ? 'border-rose-500/30 text-rose-300'
                    : 'border-violet-500/30 text-violet-300';
              return (
                <div
                  key={toast.id}
                  role="status"
                  className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-white/10 bg-void-700/95 px-4 py-3 shadow-2xl backdrop-blur-xl animate-fade-up"
                >
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white">{toast.title}</p>
                    {toast.message && <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{toast.message}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(toast.id)}
                    className="shrink-0 rounded p-1 text-slate-500 transition hover:bg-white/[0.06] hover:text-white"
                    aria-label="Fechar notificação"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast deve ser usado dentro de ToastProvider.');
  return context;
}
