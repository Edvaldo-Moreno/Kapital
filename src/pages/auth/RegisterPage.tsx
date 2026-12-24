import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Smartphone, UserRound, Users, AlertCircle } from 'lucide-react';
import AuthLayout from '../../components/layout/AuthLayout';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  normalizePhone,
  passwordStrength,
  validateFullName,
  validatePasswordsMatch,
  validatePassword,
  validatePhone,
  validateReferralCode,
} from '../../lib/validation';

export default function RegisterPage() {
  const { signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const refCode = (searchParams.get('ref') ?? '').toUpperCase();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [referral, setReferral] = useState(refCode);
  const [accepted, setAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(password);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const nextErrors: Record<string, string> = {};
    const name = validateFullName(fullName);
    if (!name.valid) nextErrors.fullName = name.error!;
    const tel = validatePhone(phone);
    if (!tel.valid) nextErrors.phone = tel.error!;
    const pass = validatePassword(password);
    if (!pass.valid) nextErrors.password = pass.error!;
    const match = validatePasswordsMatch(password, confirm);
    if (!match.valid) nextErrors.confirm = match.error!;
    const ref = validateReferralCode(referral);
    if (!ref.valid) nextErrors.referral = ref.error!;
    if (!accepted) nextErrors.accepted = 'Deve aceitar os termos para criar a conta.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setLoading(true);
    try {
      const user = await signUp({
        fullName: fullName.trim(),
        phone: normalizePhone(phone),
        password,
        referralCode: referral.trim().toUpperCase() || undefined,
      });
      toast.success('Conta criada com sucesso.', `Bem-vindo à KAPITAL, ${user.fullName.split(' ')[0]}.`);
      navigate(user.role === 'admin' ? '/admin' : '/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Criar a sua conta"
      description="Registe-se em poucos minutos e aceda à sua carteira KAPITAL."
      footer={
        <p className="text-center text-sm text-slate-400">
          Já tem conta?{' '}
          <Link to="/entrar" className="font-semibold text-violet-300 hover:text-violet-200">
            Iniciar sessão
          </Link>
        </p>
      }
    >
      {refCode && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-4 py-3 text-sm text-emerald-200">
          <Users className="h-4 w-4" />
          Código de referência aplicado: <span className="font-mono font-semibold">{refCode}</span>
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
          label="Nome completo"
          name="fullName"
          autoComplete="name"
          placeholder="Ex.: Ana Cristina Domingos"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          icon={<UserRound className="h-4 w-4" />}
          error={errors.fullName}
        />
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
          error={errors.phone}
          hint="Número angolano de 9 dígitos, começando por 9."
        />
        <div className="relative">
          <Input
            label="Palavra-passe"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<LockKeyhole className="h-4 w-4" />}
            error={errors.password}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-[30px] rounded p-1 text-slate-500 transition hover:text-white"
            aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          {password && (
            <div className="mt-2">
              <div className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full ${
                      i < strength.score
                        ? strength.score >= 3
                          ? 'bg-emerald-400'
                          : strength.score === 2
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                        : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Força: {strength.label}</p>
            </div>
          )}
        </div>
        <Input
          label="Confirmar palavra-passe"
          name="confirm"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repita a palavra-passe"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          icon={<LockKeyhole className="h-4 w-4" />}
          error={errors.confirm}
        />
        <Input
          label="Código de referência (opcional)"
          name="referral"
          placeholder="Ex.: KAPITAL1"
          value={referral}
          onChange={(e) => setReferral(e.target.value.toUpperCase())}
          icon={<Users className="h-4 w-4" />}
          error={errors.referral}
        />
        <div>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500"
            />
            <span>
              Confirmo que os dados são verdadeiros e aceito os termos de utilização e a política de
              privacidade da KAPITAL. Entendo que investimentos envolvem riscos e que nenhum rendimento é
              garantido.
            </span>
          </label>
          {errors.accepted && <p className="mt-1.5 text-xs font-medium text-rose-400">{errors.accepted}</p>}
        </div>
        <Button type="submit" size="lg" fullWidth loading={loading}>
          Criar conta KAPITAL
        </Button>
      </form>
    </AuthLayout>
  );
}
