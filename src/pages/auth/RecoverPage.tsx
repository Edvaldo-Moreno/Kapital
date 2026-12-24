import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Smartphone } from 'lucide-react';
import AuthLayout from '../../components/layout/AuthLayout';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { getApi } from '../../services/api';
import { normalizePhone, validatePhone } from '../../lib/validation';

export default function RecoverPage() {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const check = validatePhone(phone);
    if (!check.valid) {
      setError(check.error ?? 'Telefone inválido.');
      return;
    }
    setLoading(true);
    try {
      const api = await getApi();
      const result = await api.auth.requestRecovery(normalizePhone(phone));
      setMessage(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível processar o pedido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Recuperar acesso"
      description="Informe o número de telefone associado à conta para iniciar a recuperação."
      footer={
        <p className="text-center text-sm text-slate-400">
          Lembra-se da palavra-passe?{' '}
          <Link to="/entrar" className="font-semibold text-violet-300 hover:text-violet-200">
            Voltar ao login
          </Link>
        </p>
      }
    >
      {message ? (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.07] p-5">
          <CheckCircle2 className="mb-3 h-7 w-7 text-emerald-300" />
          <p className="text-sm leading-relaxed text-emerald-100">{message}</p>
          <Link
            to="/entrar"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-violet-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao login
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <p className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">
              {error}
            </p>
          )}
          <Input
            label="Número de telefone"
            name="phone"
            type="tel"
            inputMode="tel"
            placeholder="922 343 453"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            icon={<Smartphone className="h-4 w-4" />}
            error={error}
            autoFocus
          />
          <Button type="submit" size="lg" fullWidth loading={loading}>
            Enviar pedido de recuperação
          </Button>
          <p className="text-xs leading-relaxed text-slate-500">
            Em produção, a recuperação por telefone exige um fornecedor SMS configurado no Supabase. Sem
            essa configuração, a reposição é efectuada com segurança pelo painel administrativo.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
