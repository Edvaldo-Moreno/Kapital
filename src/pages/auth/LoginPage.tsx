import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Smartphone, AlertCircle } from 'lucide-react';
import AuthLayout from '../../components/layout/AuthLayout';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { appMode } from '../../services/api';
import { validatePhone } from '../../lib/validation';
import { normalizePhone } from '../../lib/validation';

export default function LoginPage() {
  const { signIn } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setFieldError('');
    const check = validatePhone(phone);
    if (!check.valid) {
      setFieldError(check.error ?? 'Telefone inválido.');
      return;
    }
    if (!password) {
      setFieldError('Informe a sua palavra-passe.');
      return;
    }
    setLoading(true);
    try {
      const user = await signIn(normalizePhone(phone), password, remember);
      toast.success(`Bem-vindo, ${user.fullName.split(' ')[0]}.`);
      navigate(user.role === 'admin' ? '/admin' : from && from !== '/entrar' ? from : '/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar sessão.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Iniciar sessão"
      description="Aceda à sua carteira, investimentos e histórico KAPITAL."
      footer={
        <p className="text-center text-sm text-slate-400">
          Ainda não tem conta?{' '}
          <Link to="/registar" className="font-semibold text-violet-300 hover:text-violet-200">
            Criar conta
          </Link>
        </p>
      }
    >
      {appMode() === 'demo' && (
        <div className="mb-5 rounded-xl border border-violet-500/20 bg-violet-500/[0.06] p-4 text-xs leading-relaxed text-violet-100/90">
          <p className="font-semibold text-violet-200">Acesso de demonstração</p>
          <p className="mt-1">
            Administração: <span className="font-mono">900000000</span> /{' '}
            <span className="font-mono">Kapital@2026</span>. Pode também criar uma conta de utilizador no
            registo para testar os fluxos.
          </p>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input
          label="Número de telefone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="922 343 453"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          icon={<Smartphone className="h-4 w-4" />}
          error={fieldError}
          autoFocus
        />
        <div>
          <div className="relative">
            <Input
              label="Palavra-passe"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<LockKeyhole className="h-4 w-4" />}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-[30px] rounded p-1 text-slate-500 transition hover:text-white"
              aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500"
              />
              Manter sessão iniciada
            </label>
            <Link to="/recuperar" className="text-sm font-medium text-violet-300 hover:text-violet-200">
              Recuperar acesso
            </Link>
          </div>
        </div>
        <Button type="submit" size="lg" fullWidth loading={loading}>
          Entrar na KAPITAL
        </Button>
      </form>

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-600">
        Acesso protegido. As tentativas excessivas são temporariamente bloqueadas.
      </p>
    </AuthLayout>
  );
}
