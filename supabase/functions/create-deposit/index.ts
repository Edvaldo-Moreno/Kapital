/**
 * KAPITAL — Registo de depósito com comprovativo.
 *
 * Verifica o JWT do utilizador, valida o valor e o ficheiro, calcula o
 * SHA-256 do comprovativo, impede duplicados, guarda o ficheiro no bucket
 * privado e cria o pedido pendente. O saldo NÃO é alterado aqui: só a
 * função approve_deposit (RPC, privilégios controlados) o faz.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Não autenticado.' }, 401);

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: 'Sessão inválida.' }, 401);

    const service = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data: profile, error: profileError } = await service
      .from('profiles')
      .select('full_name, status')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (profileError) return json({ error: 'Não foi possível validar a conta.' }, 500);
    if (!profile) return json({ error: 'Perfil não encontrado.' }, 403);
    if (profile.status !== 'active') return json({ error: 'Conta bloqueada.' }, 403);

    const form = await req.formData();
    const amount = Number(form.get('amount'));
    const method = String(form.get('method') ?? '');
    const reference = String(form.get('reference') ?? '').trim();
    const idempotencyKey = String(form.get('idempotencyKey') ?? '') || crypto.randomUUID();
    const file = form.get('file');

    if (!Number.isInteger(amount) || amount < 1000) {
      return json({ error: 'Valor de depósito inválido.' }, 400);
    }
    if (amount > 100_000_000) {
      return json({ error: 'Valor de depósito acima do limite.' }, 400);
    }
    if (!['multicaixa', 'paypay', 'unitel', 'iban'].includes(method)) {
      return json({ error: 'Método de pagamento inválido.' }, 400);
    }
    if (!(file instanceof File)) {
      return json({ error: 'Anexe o comprovativo do pagamento.' }, 400);
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return json({ error: 'Comprovativo inválido. Use JPG, PNG, WEBP ou PDF.' }, 400);
    }
    if (file.size > MAX_FILE_BYTES) {
      return json({ error: 'O comprovativo não pode exceder 4 MB.' }, 400);
    }

    const { data: methodRow } = await service
      .from('payment_methods')
      .select('active')
      .eq('key', method)
      .maybeSingle();
    if (!methodRow?.active) {
      return json({ error: 'O método de pagamento seleccionado não está disponível.' }, 400);
    }

    const buffer = await file.arrayBuffer();
    const hash = await sha256(buffer);

    const { data: duplicate } = await service
      .from('deposits')
      .select('id')
      .eq('receipt_hash', hash)
      .neq('status', 'rejected')
      .maybeSingle();
    if (duplicate) {
      return json({ error: 'Este comprovativo já foi utilizado noutro pedido.' }, 409);
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const path = `${authData.user.id}/${Date.now()}-${safeName}`;
    const { error: uploadError } = await service.storage
      .from('receipts')
      .upload(path, new Blob([buffer], { type: file.type }), {
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) {
      return json({ error: 'Não foi possível guardar o comprovativo.' }, 500);
    }

    const { data: deposit, error: insertError } = await service
      .from('deposits')
      .insert({
        user_id: authData.user.id,
        amount,
        method,
        status: 'pending',
        reference,
        receipt_path: path,
        receipt_hash: hash,
        idempotency_key: idempotencyKey,
      })
      .select('*')
      .single();
    if (insertError) {
      await service.storage.from('receipts').remove([path]);
      const message =
        insertError.code === '23505'
          ? insertError.message.includes('idempotency_key')
            ? 'Este pedido de depósito já foi registado.'
            : 'Este comprovativo já foi registado.'
          : 'Não foi possível registar o depósito.';
      return json({ error: message }, 409);
    }

    await service.from('activity_logs').insert({
      actor_id: authData.user.id,
      actor_name: profile.full_name,
      action: 'DEPOSIT_REQUESTED',
      entity_type: 'deposit',
      entity_id: deposit.id,
      details: { amount, method },
    });

    return json({ deposit });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado.';
    return json({ error: message }, 500);
  }
});
