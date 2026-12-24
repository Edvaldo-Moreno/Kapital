/**
 * KAPITAL — Reposição de palavra-passe pela administração.
 * Usa o SDK de administração do Supabase (service role), disponível apenas
 * no servidor, e exige que o chamador seja administrador activo.
 */

import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, json } from '../_shared/cors.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: 'Sessão inválida.' }, 401);

    const service = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data: adminRow } = await service
      .from('admin_users')
      .select('user_id')
      .eq('user_id', authData.user.id)
      .maybeSingle();
    const { data: profile } = await service
      .from('profiles')
      .select('role, status')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (!adminRow || profile?.role !== 'admin' || profile?.status !== 'active') {
      return json({ error: 'Sem permissão administrativa.' }, 403);
    }

    const body = await req.json().catch(() => null);
    const userId = String(body?.userId ?? '');
    const newPassword = String(body?.newPassword ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
      return json({ error: 'Utilizador inválido.' }, 400);
    }
    if (newPassword.length < 8 || !/[A-Za-zÀ-ÿ]/.test(newPassword) || !/\d/.test(newPassword)) {
      return json({ error: 'A nova palavra-passe deve ter 8+ caracteres, letras e números.' }, 400);
    }

    const { error: updateError } = await service.auth.admin.updateUserById(userId, {
      password: newPassword,
    });
    if (updateError) return json({ error: updateError.message }, 400);

    await service.from('activity_logs').insert({
      actor_id: authData.user.id,
      actor_name: 'Administrador',
      action: 'PASSWORD_RESET',
      entity_type: 'user',
      entity_id: userId,
      details: { via: 'admin_panel' },
    });

    return json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado.';
    return json({ error: message }, 500);
  }
});
