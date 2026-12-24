\set ON_ERROR_STOP on
drop schema if exists public cascade;
drop schema if exists auth cascade;
drop schema if exists storage cascade;

create schema public;
create schema auth;
create schema storage;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb
);

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('kapital.uid', true), '')::uuid
$$;

create table storage.buckets (
  id text primary key,
  name text,
  public boolean,
  file_size_limit bigint
);

create table storage.objects (
  name text,
  bucket_id text
);

create or replace function storage.foldername(n text)
returns text[] language sql immutable as $$
  select string_to_array(regexp_replace(n, '/[^/]+$', ''), '/')
$$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;

\i supabase/schema.sql

-- Utilizadores de teste (o trigger cria perfis e carteiras)
insert into auth.users (id, email, raw_user_meta_data) values (
  '00000000-0000-4000-8000-000000000001',
  '244900000000@phone.kapital.ao',
  jsonb_build_object('full_name', 'Administrador Teste', 'phone', '900000000')
);

do $$
declare v_code text;
begin
  select referral_code into v_code from public.profiles where phone = '900000000';
  insert into auth.users (id, email, raw_user_meta_data) values (
    '00000000-0000-4000-8000-000000000002',
    '244911111111@phone.kapital.ao',
    jsonb_build_object('full_name', 'Alice Teste', 'phone', '911111111', 'referral_code', v_code)
  );
end $$;

-- Promoção administrativa (tal como indicado no esquema)
update public.profiles set role = 'admin' where phone = '900000000';
insert into public.admin_users (user_id)
  select id from public.profiles where phone = '900000000'
  on conflict (user_id) do nothing;

-- Testes funcionais
do $$
declare
  v_admin uuid := '00000000-0000-4000-8000-000000000001';
  v_alice uuid := '00000000-0000-4000-8000-000000000002';
  v_dep uuid;
  v_wd uuid;
  v_plan uuid;
  v_inv uuid;
  v_wallet public.wallets;
  v_stats jsonb;
  v_team jsonb;
begin
  perform set_config('kapital.uid', v_admin::text, false);
  if not public.is_admin() then raise exception 'Falha: admin não reconhecido'; end if;

  insert into public.deposits (user_id, amount, method, status, receipt_path, receipt_hash, idempotency_key)
  values (v_alice, 10000, 'multicaixa', 'pending', 'receipts/alice/1.png', 'hash-teste-1', gen_random_uuid()::text)
  returning id into v_dep;

  perform public.approve_deposit(v_dep);
  select * into v_wallet from public.wallets where user_id = v_alice;
  if v_wallet.available_balance <> 10000 or v_wallet.total_deposited <> 10000 then
    raise exception 'Falha: aprovação do depósito não creditou correctamente';
  end if;

  begin
    perform public.approve_deposit(v_dep);
    raise exception 'Falha: aprovação dupla permitida';
  exception when others then
    if sqlerrm not like '%já foi analisado%' then raise; end if;
  end;

  perform set_config('kapital.uid', v_alice::text, false);
  v_wd := public.request_withdrawal(3000, 'multicaixa', '911111111', 'idem-teste-1');
  select * into v_wallet from public.wallets where user_id = v_alice;
  if v_wallet.available_balance <> 7000 or v_wallet.pending_withdrawal <> 3000 then
    raise exception 'Falha: reserva do levantamento incorrecta';
  end if;

  begin
    perform public.request_withdrawal(3000, 'multicaixa', '911111111');
    raise exception 'Falha: levantamento duplicado permitido';
  exception when others then
    if sqlerrm not like '%já foi registado%' then raise; end if;
  end;

  perform set_config('kapital.uid', v_admin::text, false);
  perform public.approve_withdrawal(v_wd);
  perform public.mark_withdrawal_paid(v_wd);
  select * into v_wallet from public.wallets where user_id = v_alice;
  if v_wallet.pending_withdrawal <> 0 or v_wallet.total_withdrawn <> 3000 or v_wallet.available_balance <> 7000 then
    raise exception 'Falha: pagamento do levantamento incorrecto';
  end if;

  begin
    insert into public.investment_plans (name, entry_amount, duration_days, terms, status)
    values ('Plano Inválido', 1000, null, '', 'active');
    raise exception 'Falha: plano incompleto foi activado';
  exception when others then
    if sqlerrm not like '%duração%' then raise; end if;
    raise notice 'Validação de plano incompleto: OK';
  end;

  begin
    update public.payment_methods set active = true where key = 'unitel';
    raise exception 'Falha: método sem número foi activado';
  exception when check_violation then
    raise notice 'Validação de método sem número: OK';
  end;

  select * into v_wallet from public.wallets where user_id = v_alice;
  raise notice 'DEBUG saldo antes idem: disponível % pendente %', v_wallet.available_balance, v_wallet.pending_withdrawal;
  begin
    perform public.request_withdrawal(1000, 'multicaixa', '911111111', 'idem-teste-1');
    raise exception 'Falha: chave de idempotência reutilizada';
  exception when others then
    if sqlerrm not like '%já foi registado%' then raise; end if;
    raise notice 'Idempotência de levantamento: OK';
  end;

  insert into public.investment_plans (name, entry_amount, duration_days, terms, start_date, end_date, status)
  values ('Plano Teste SQL', 5000, 10, 'Condições de teste', current_date, current_date + 10, 'active')
  returning id into v_plan;

  perform set_config('kapital.uid', v_alice::text, false);
  v_inv := public.invest(v_plan);
  select * into v_wallet from public.wallets where user_id = v_alice;
  if v_wallet.invested_balance <> 5000 or v_wallet.available_balance <> 2000 then
    raise exception 'Falha: investimento não moveu saldos';
  end if;

  begin
    perform public.invest(v_plan);
    raise exception 'Falha: investimento duplicado permitido';
  exception when others then
    if sqlerrm not like '%existe um investimento activo%' then raise; end if;
  end;

  perform set_config('kapital.uid', v_admin::text, false);
  perform public.admin_complete_investment(v_inv, 250);
  select * into v_wallet from public.wallets where user_id = v_alice;
  if v_wallet.invested_balance <> 0 or v_wallet.available_balance <> 7250 or v_wallet.total_earned <> 250 then
    raise exception 'Falha: conclusão do investimento incorrecta';
  end if;

  v_stats := public.get_admin_stats();
  if (v_stats->>'totalUsers')::int <> 1 then raise exception 'Falha: estatísticas de utilizadores'; end if;
  if (v_stats->>'approvedDeposits')::int <> 1 then raise exception 'Falha: estatísticas de depósitos'; end if;
  if (v_stats->>'paidWithdrawalsAmount')::bigint <> 3000 then raise exception 'Falha: estatísticas de levantamentos'; end if;

  v_team := public.get_team_overview();
  if (v_team->'stats'->>'totalMembers')::int <> 1 then
    raise exception 'Falha: estatísticas da equipa';
  end if;

  if (select count(*) from public.referrals where referrer_id = v_admin and referred_id = v_alice) <> 1 then
    raise exception 'Falha: referência não associada';
  end if;

  if (select count(*) from public.transactions where user_id = v_alice) < 4 then
    raise exception 'Falha: transações não registadas';
  end if;

  if (select count(*) from public.activity_logs where action in ('DEPOSIT_APPROVED','WITHDRAWAL_PAID','INVESTMENT_COMPLETED')) < 3 then
    raise exception 'Falha: auditoria incompleta';
  end if;

  raise notice 'TESTES SQL: OK';
end $$;

-- Testes de RLS com o papel authenticated
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

set role authenticated;
select set_config('kapital.uid', '00000000-0000-4000-8000-000000000002', false);
do $$
declare v int;
begin
  select count(*) into v from public.wallets;
  if v <> 1 then raise exception 'RLS: utilizador vê % carteiras em vez de 1', v; end if;
  select count(*) into v from public.profiles;
  if v <> 1 then raise exception 'RLS: utilizador vê % perfis em vez de 1', v; end if;
  select count(*) into v from public.deposits;
  if v <> 1 then raise exception 'RLS: utilizador vê % depósitos em vez de 1', v; end if;
  begin
    update public.wallets set available_balance = 999999;
    raise exception 'RLS: actualização directa de saldo permitida';
  exception when insufficient_privilege then
    raise notice 'RLS: actualização directa de saldo bloqueada';
  end;
  raise notice 'TESTES RLS UTILIZADOR: OK';
end $$;

select set_config('kapital.uid', '00000000-0000-4000-8000-000000000001', false);
do $$
declare v int;
begin
  select count(*) into v from public.profiles;
  if v <> 2 then raise exception 'RLS admin: vê % perfis em vez de 2', v; end if;
  raise notice 'TESTES RLS ADMIN: OK';
end $$;
reset role;
