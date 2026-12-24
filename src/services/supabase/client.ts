import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY são obrigatórias para o modo Supabase.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * O Supabase Autenticação não aceita telefone+password sem um fornecedor
 * SMS configurado. Para manter o login por número angolano, derivamos um
 * e-mail interno único a partir do telefone. O número real fica guardado e
 * validado em profiles.phone. Ver README para a alternativa com OTP/SMS.
 */
export function phoneToEmail(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^244/, '').slice(-9);
  return `244${digits}@phone.kapital.ao`;
}

export function mapError(error: { message: string } | null): Error {
  if (!error) return new Error('Erro inesperado. Tente novamente.');
  const message = error.message ?? '';
  if (message.includes('Email not confirmed')) {
    return new Error(
      'A conta ainda não foi confirmada. Em produção, configure a confirmação no Supabase ou o fornecedor SMS.',
    );
  }
  if (message.includes('Invalid login credentials')) {
    return new Error('Telefone ou palavra-passe incorrectos.');
  }
  if (message.includes('rate limit') || message.includes('Too many')) {
    return new Error('Demasiadas tentativas. Aguarde alguns minutos.');
  }
  return new Error(message);
}
