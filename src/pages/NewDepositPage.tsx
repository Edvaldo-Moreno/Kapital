import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  FileImage,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useToast } from '../context/ToastContext';
import { getApi } from '../services/api';
import type { PaymentMethod, PlatformSettings } from '../lib/types';
import { copyText } from '../lib/clipboard';
import { formatKz, uid } from '../lib/format';
import { validateAmount } from '../lib/validation';

const METHOD_LABELS: Record<string, string> = {
  multicaixa: 'Multicaixa Express',
  paypay: 'PayPay',
  unitel: 'Unitel Money',
  iban: 'IBAN',
};

export default function NewDepositPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const idempotencyKey = useRef(uid('dep'));

  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('multicaixa');
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const api = await getApi();
        const [m, s] = await Promise.all([api.paymentMethods(), api.settings()]);
        if (!active) return;
        const activeMethods = m.filter((x) => x.active);
        setMethods(m);
        setSettings(s);
        if (activeMethods[0]) setMethod(activeMethods[0].key);
      } catch (err) {
        toast.error('Não foi possível carregar os métodos de pagamento.');
      } finally {
        if (active) setPreparing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreview(null);
  }, [file]);

  const selected = methods.find((m) => m.key === method);

  const copyNumber = async () => {
    if (!selected?.number) return;
    const ok = await copyText(selected.number);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast.success('Número copiado.');
    } else {
      toast.error('Não foi possível copiar.');
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setErrors({});
    const numeric = Number(amount.replace(/\s/g, ''));
    const check = validateAmount(numeric, settings?.minDeposit ?? 1000);
    if (!check.valid) {
      setErrors((e) => ({ ...e, amount: check.error! }));
      return;
    }
    if (!methods.some((m) => m.key === method && m.active)) {
      setErrors((e) => ({ ...e, method: 'Escolha um método disponível.' }));
      return;
    }
    if (!file) {
      setErrors((e) => ({ ...e, file: 'Anexe o comprovativo do pagamento.' }));
      return;
    }
    setLoading(true);
    try {
      const api = await getApi();
      await api.deposits.create({
        amount: numeric,
        method: method as PaymentMethod['key'],
        reference,
        receiptFile: file,
        idempotencyKey: idempotencyKey.current,
      });
      toast.success('Depósito registado.', 'O pedido ficou pendente de validação administrativa.');
      navigate('/app/depositos');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registar o depósito.');
    } finally {
      setLoading(false);
    }
  };

  if (preparing) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-10 w-48" />
        <div className="skeleton h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <Link to="/app/depositos" className="mb-5 inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white">
        <ArrowLeft className="h-4 w-4" />
        Voltar aos depósitos
      </Link>
      <PageHeader
        eyebrow="Novo depósito"
        title="Depositar na KAPITAL"
        description="Escolha o valor, realize o pagamento e envie o comprovativo para validação."
      />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <form onSubmit={submit} className="card p-6 sm:p-7" noValidate>
          <div className="space-y-5">
            <Input
              label="Valor do depósito"
              name="amount"
              inputMode="numeric"
              placeholder="5 000"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d\s]/g, ''))}
              rightSlot={<span className="font-semibold text-slate-400">Kz</span>}
              error={errors.amount}
              hint={`Valor mínimo: ${formatKz(settings?.minDeposit ?? 1000)}`}
              autoFocus
            />
            <Select
              label="Método de pagamento"
              name="method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              error={errors.method}
            >
              {methods.map((m) => (
                <option key={m.key} value={m.key} disabled={!m.active}>
                  {m.label}
                  {m.active ? '' : ' — indisponível'}
                </option>
              ))}
            </Select>

            {selected && selected.active && (
              <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-white">{selected.label}</p>
                  <CreditCard className="h-5 w-5 text-violet-300" />
                </div>
                <p className="mt-3 text-xs text-slate-400">Envie o pagamento para:</p>
                <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-void-900/70 px-4 py-3">
                  <p className="font-mono text-xl font-semibold tracking-wider text-white">{selected.number}</p>
                  <button
                    type="button"
                    onClick={copyNumber}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-violet-500/40 hover:text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-400">{selected.instructions}</p>
              </div>
            )}

            <Input
              label="Referência do pagamento (opcional)"
              name="reference"
              placeholder="Ex.: código da transação Multicaixa"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              hint="Ajuda a administração a localizar o seu pagamento."
            />

            <div>
              <label className="label">Comprovativo do pagamento</label>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-5 py-7 text-center transition ${
                  errors.file
                    ? 'border-rose-500/50 bg-rose-500/[0.04]'
                    : 'border-white/15 bg-white/[0.02] hover:border-violet-500/40 hover:bg-violet-500/[0.04]'
                }`}
              >
                {preview ? (
                  <img src={preview} alt="Pré-visualização" className="max-h-32 rounded-lg object-contain" />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/[0.08] text-violet-300">
                    <Upload className="h-5 w-5" />
                  </span>
                )}
                <span className="text-sm font-medium text-white">
                  {file ? file.name : 'Clique para anexar o comprovativo'}
                </span>
                <span className="text-xs text-slate-500">JPG, PNG, WEBP ou PDF · máximo 4 MB</span>
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0] ?? null;
                  setFile(selectedFile);
                  if (selectedFile && selectedFile.size > 4 * 1024 * 1024) {
                    setErrors((prev) => ({ ...prev, file: 'O ficheiro não pode exceder 4 MB.' }));
                  } else {
                    setErrors((prev) => ({ ...prev, file: '' }));
                  }
                }}
              />
              {errors.file && <p className="mt-1.5 text-xs font-medium text-rose-400">{errors.file}</p>}
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200/90">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              O envio do comprovativo cria um pedido pendente. O saldo só é creditado após validação da
              administração.
            </div>

            <Button type="submit" size="lg" fullWidth loading={loading} icon={<FileImage className="h-4 w-4" />}>
              Enviar pedido de depósito
            </Button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-white">Como funciona</h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-400">
              {[
                'Escolha o valor e o método.',
                'Realize o pagamento externo.',
                'Anexe o comprovativo.',
                'Aguarde a validação administrativa.',
              ].map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/[0.12] text-xs font-semibold text-violet-200">
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-white">Métodos disponíveis</h2>
            <ul className="mt-3 space-y-2">
              {methods.map((m) => (
                <li key={m.key} className="flex items-center justify-between text-xs">
                  <span className={m.active ? 'text-slate-300' : 'text-slate-600'}>
                    {METHOD_LABELS[m.key] ?? m.label}
                  </span>
                  <span className={`badge ${m.active ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300' : 'border-white/10 bg-white/[0.03] text-slate-500'}`}>
                    {m.active ? 'Activo' : 'Indisponível'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
