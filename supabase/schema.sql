-- ============================================================
-- KAPITAL — Esquema PostgreSQL / Supabase
-- Executar no SQL Editor do Supabase (ou supabase db push).
--
-- Segurança:
--  • RLS activa em todas as tabelas de dados.
--  • Saldos só alterados por funções SECURITY DEFINER.
--  • Aprovações exigem is_admin() verificado no servidor.
--  • Todas as operações financeiras registam auditoria.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Tipos
-- ------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('user', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('active', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.deposit_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.withdrawal_status as enum ('pending', 'processing', 'paid', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method_key as enum ('multicaixa', 'paypay', 'unitel', 'iban');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_status as enum ('draft', 'active', 'inactive');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.investment_status as enum ('active', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------
-- Tabelas
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 120),
  phone text not null unique check (phone ~ '^9[0-9]{8}$'),
  role public.user_role not null default 'user',
  status public.account_status not null default 'active',
  referral_code text not null unique,
  referred_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  available_balance bigint not null default 0 check (available_balance >= 0),
  invested_balance bigint not null default 0 check (invested_balance >= 0),
  pending_withdrawal bigint not null default 0 check (pending_withdrawal >= 0),
  total_earned bigint not null default 0 check (total_earned >= 0),
  total_deposited bigint not null default 0 check (total_deposited >= 0),
  total_withdrawn bigint not null default 0 check (total_withdrawn >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount >= 1000),
  method public.payment_method_key not null,
  status public.deposit_status not null default 'pending',
  reference text not null default '',
  receipt_path text,
  receipt_hash text,
  idempotency_key text not null unique,
  reviewer_id uuid references public.profiles(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount >= 1000),
  method public.payment_method_key not null,
  destination text not null check (char_length(destination) between 5 and 120),
  status public.withdrawal_status not null default 'pending',
  idempotency_key text not null unique,
  reviewer_id uuid references public.profiles(id),
  reviewed_at timestamptz,
  paid_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('deposit','withdrawal','investment','investment_return','adjustment')),
  amount bigint not null check (amount > 0),
  direction text not null check (direction in ('credit','debit')),
  balance_after bigint not null,
  description text not null,
  reference_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.investment_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  entry_amount bigint not null check (entry_amount > 0),
  duration_days integer check (duration_days is null or duration_days > 0),
  terms text not null default '',
  expected_return_pct numeric(6,2) check (expected_return_pct is null or expected_return_pct between 0 and 1000),
  category text not null default 'long_term' check (category in ('short_term', 'long_term')),
  total_payout_amount bigint check (total_payout_amount is null or total_payout_amount >= entry_amount),
  required_vip_level integer not null default 0 check (required_vip_level between 0 and 10),
  start_date date,
  end_date date,
  status public.plan_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

-- Migração idempotente para bases existentes (VIP v2)
alter table public.investment_plans
  add column if not exists category text not null default 'long_term'
    check (category in ('short_term', 'long_term'));

alter table public.investment_plans
  add column if not exists total_payout_amount bigint;

alter table public.investment_plans
  add column if not exists required_vip_level integer not null default 0
    check (required_vip_level between 0 and 10);

create table if not exists public.user_vip_status (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_vip_level integer not null default 0 check (current_vip_level between 0 and 10),
  long_term_investments_count integer not null default 0 check (long_term_investments_count >= 0),
  short_term_unlocked boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.investment_plans(id),
  plan_name text not null,
  amount bigint not null check (amount > 0),
  expected_return_pct numeric(6,2),
  start_date date not null default current_date,
  end_date date,
  status public.investment_status not null default 'active',
  earnings bigint check (earnings is null or earnings >= 0),
  completed_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_id)
);

create table if not exists public.admin_users (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  permissions jsonb not null default '{"deposits":true,"withdrawals":true,"users":true,"plans":true,"settings":true}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text not null default 'Sistema',
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  key public.payment_method_key primary key,
  label text not null,
  number text not null default '',
  instructions text not null default '',
  active boolean not null default false,
  updated_at timestamptz not null default now(),
  check (active = false or char_length(trim(number)) > 0)
);

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Índices
-- ------------------------------------------------------------
create index if not exists deposits_user_idx on public.deposits (user_id, created_at desc);
create index if not exists deposits_status_idx on public.deposits (status, created_at desc);
create index if not exists withdrawals_user_idx on public.withdrawals (user_id, created_at desc);
create index if not exists withdrawals_status_idx on public.withdrawals (status, created_at desc);
create index if not exists transactions_user_idx on public.transactions (user_id, created_at desc);
create index if not exists investments_user_idx on public.investments (user_id, status);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);
create index if not exists profiles_phone_idx on public.profiles (phone);
create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);
create unique index if not exists deposits_receipt_hash_pending_idx
  on public.deposits (receipt_hash) where receipt_hash is not null and status <> 'rejected';
create unique index if not exists withdrawals_pending_unique_idx
  on public.withdrawals (user_id, amount, method, destination) where status = 'pending';
create unique index if not exists investments_active_unique_idx
  on public.investments (user_id, plan_id) where status = 'active';

-- ------------------------------------------------------------
-- Funções auxiliares
-- ------------------------------------------------------------
create or replace function public.generate_referral_code()
returns text language plpgsql volatile as $$
declare
  v_code text;
  v_i integer := 0;
begin
  loop
    v_code := upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 8));
    exit when not exists (select 1 from public.profiles where referral_code = v_code);
    v_i := v_i + 1;
    if v_i > 20 then
      v_code := upper('K' || substring(md5(clock_timestamp()::text) from 1 for 7));
      exit;
    end if;
  end loop;
  return v_code;
end;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.admin_users au
    join public.profiles p on p.id = au.user_id
    where au.user_id = auth.uid()
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;

create or replace function public.is_account_active()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select status = 'active'
    from public.profiles
    where id = auth.uid()
  ), false);
$$;

alter table public.profiles
  alter column referral_code set default public.generate_referral_code();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.create_wallet_for_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.wallets (user_id) values (new.id)
  on conflict (user_id) do nothing;
  if new.referred_by is not null then
    insert into public.referrals (referrer_id, referred_id)
    values (new.referred_by, new.id)
    on conflict (referred_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.create_wallet_for_profile();

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger wallets_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

create trigger plans_updated_at
  before update on public.investment_plans
  for each row execute function public.set_updated_at();

create trigger payment_methods_updated_at
  before update on public.payment_methods
  for each row execute function public.set_updated_at();

create trigger settings_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Sistema VIP v2: funções de nível e desbloqueio
-- ------------------------------------------------------------
create or replace function public.calculate_user_vip_level(p_user_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select least(10, count(*)::integer)
  from public.investments i
  join public.investment_plans p on p.id = i.plan_id
  where i.user_id = p_user_id
    and i.status in ('active', 'completed')
    and coalesce(p.category, 'long_term') = 'long_term';
$$;

create or replace function public.can_access_short_term(p_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.calculate_user_vip_level(p_user_id) >= 1;
$$;

create or replace function public.refresh_user_vip_status(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_long_term_count integer;
  v_vip_level integer;
  v_short_term_unlocked boolean;
begin
  select count(*)::integer into v_long_term_count
  from public.investments i
  join public.investment_plans p on p.id = i.plan_id
  where i.user_id = p_user_id
    and i.status in ('active', 'completed')
    and coalesce(p.category, 'long_term') = 'long_term';

  v_vip_level := least(10, coalesce(v_long_term_count, 0));
  v_short_term_unlocked := v_vip_level >= 1;

  insert into public.user_vip_status (
    user_id, current_vip_level, long_term_investments_count, short_term_unlocked, updated_at
  )
  values (p_user_id, v_vip_level, coalesce(v_long_term_count, 0), v_short_term_unlocked, now())
  on conflict (user_id) do update set
    current_vip_level = excluded.current_vip_level,
    long_term_investments_count = excluded.long_term_investments_count,
    short_term_unlocked = excluded.short_term_unlocked,
    updated_at = now();
end;
$$;

-- ------------------------------------------------------------
-- Validação de planos (não permitir activação incompleta)
-- ------------------------------------------------------------
create or replace function public.validate_plan_activation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.category = 'long_term' then
    if new.duration_days is not null and new.duration_days not in (31, 91) then
      raise exception 'Planos de longo prazo devem ter duração de 31 ou 91 dias.';
    end if;
  elsif new.category = 'short_term' then
    if new.duration_days is not null and new.duration_days not in (1, 3, 7) then
      raise exception 'Planos VIP devem ter duração de 24h (1 dia), 3 ou 7 dias.';
    end if;
  end if;

  if new.total_payout_amount is not null and new.total_payout_amount < new.entry_amount then
    raise exception 'O valor total de retorno não pode ser inferior ao valor de entrada.';
  end if;

  if new.status = 'active' then
    if new.duration_days is null or new.duration_days <= 0 then
      raise exception 'Defina a duração do plano antes de o activar.';
    end if;
    if new.category = 'long_term' and new.duration_days not in (31, 91) then
      raise exception 'Planos de longo prazo devem ter duração de 31 ou 91 dias.';
    end if;
    if new.category = 'short_term' and new.duration_days not in (1, 3, 7) then
      raise exception 'Planos VIP devem ter duração de 24h (1 dia), 3 ou 7 dias.';
    end if;
    if new.total_payout_amount is null or new.total_payout_amount < new.entry_amount then
      raise exception 'Defina o valor total de retorno (total_payout_amount) antes de activar o plano.';
    end if;
    if char_length(trim(coalesce(new.terms, ''))) = 0 then
      raise exception 'Defina as condições do plano antes de o activar.';
    end if;
  end if;
  return new;
end;
$$;

create trigger investment_plans_validate
  before insert or update on public.investment_plans
  for each row execute function public.validate_plan_activation();

-- ------------------------------------------------------------
-- Criação automática de perfil a partir do Supabase Auth
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_phone text;
  v_referrer uuid;
  v_code text;
  v_bonus_cfg jsonb;
  v_bonus_amount bigint := 0;
  v_ref_wallet public.wallets;
begin
  v_code := nullif(trim(coalesce(new.raw_user_meta_data->>'referral_code', '')), '');
  v_phone := coalesce(
    nullif(new.raw_user_meta_data->>'phone', ''),
    regexp_replace(coalesce(new.email, ''), '^244([0-9]{9})@.*$', '\1')
  );

  if v_code is not null then
    select id into v_referrer
    from public.profiles
    where upper(referral_code) = upper(v_code)
      and id <> new.id;
  end if;

  insert into public.profiles (id, full_name, phone, referred_by)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), 'Utilizador KAPITAL'),
    v_phone,
    v_referrer
  );

  insert into public.user_vip_status (user_id, current_vip_level, long_term_investments_count, short_term_unlocked)
  values (new.id, 0, 0, false)
  on conflict (user_id) do nothing;

  -- Bónus de convite no registo
  if v_referrer is not null then
    select value into v_bonus_cfg
    from public.platform_settings
    where key = 'referral_bonus';

    if v_bonus_cfg is not null and coalesce(v_bonus_cfg->>'trigger', '') = 'registration' then
      v_bonus_amount := coalesce((v_bonus_cfg->>'amount')::bigint, 0);
    end if;

    if v_bonus_amount > 0 then
      perform pg_advisory_xact_lock(hashtext('wallet:' || v_referrer::text));
      select * into v_ref_wallet from public.wallets where user_id = v_referrer for update;
      if found then
        update public.wallets
        set available_balance = available_balance + v_bonus_amount,
            total_earned = total_earned + v_bonus_amount
        where user_id = v_referrer;

        insert into public.transactions (
          user_id, type, amount, direction, balance_after, description, reference_id
        )
        values (
          v_referrer, 'adjustment', v_bonus_amount, 'credit',
          v_ref_wallet.available_balance + v_bonus_amount,
          'Bónus de convite — novo registo', new.id
        );
      end if;
    end if;
  end if;

  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Utilizador KAPITAL'),
          'USER_REGISTERED', 'user', new.id::text,
          jsonb_build_object('method', 'supabase_auth', 'referred_by', v_referrer));

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.transactions enable row level security;
alter table public.investment_plans enable row level security;
alter table public.investments enable row level security;
alter table public.referrals enable row level security;
alter table public.admin_users enable row level security;
alter table public.activity_logs enable row level security;
alter table public.payment_methods enable row level security;
alter table public.platform_settings enable row level security;
alter table public.user_vip_status enable row level security;

create policy "user_vip_status_select_own_or_admin" on public.user_vip_status
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using ((id = auth.uid() and public.is_account_active()) or public.is_admin());

-- wallets (apenas leitura; escrita só por funções)
create policy "wallets_select_own" on public.wallets
  for select to authenticated
  using (user_id = auth.uid());

-- deposits
create policy "deposits_select_own_or_admin" on public.deposits
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- withdrawals
create policy "withdrawals_select_own_or_admin" on public.withdrawals
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- transactions
create policy "transactions_select_own_or_admin" on public.transactions
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- investment plans: leitura pública autenticada
create policy "plans_select_all" on public.investment_plans
  for select to authenticated using (true);

create policy "plans_admin_insert" on public.investment_plans
  for insert to authenticated with check (public.is_admin());

create policy "plans_admin_update" on public.investment_plans
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "plans_admin_delete" on public.investment_plans
  for delete to authenticated using (public.is_admin());

-- investments
create policy "investments_select_own_or_admin" on public.investments
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- referrals
create policy "referrals_select_own" on public.referrals
  for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid() or public.is_admin());

-- admin_users: o utilizador pode ver que é administrador
create policy "admin_users_select_own" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- activity logs
create policy "logs_select_own_or_admin" on public.activity_logs
  for select to authenticated
  using (actor_id = auth.uid() or public.is_admin());

-- payment methods: leitura pública autenticada; escrita só admin
create policy "payment_methods_select" on public.payment_methods
  for select to authenticated using (true);

create policy "payment_methods_admin_update" on public.payment_methods
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- platform settings: leitura; escrita só admin
create policy "settings_select" on public.platform_settings
  for select to authenticated using (true);

create policy "settings_admin_update" on public.platform_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "settings_admin_insert" on public.platform_settings
  for insert to authenticated with check (public.is_admin());

-- ------------------------------------------------------------
-- Perfil: actualização permitida (nome completo)
-- ------------------------------------------------------------
create or replace function public.update_own_profile(p_full_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Não autenticado.'; end if;
  if p_full_name is null or char_length(trim(p_full_name)) < 3 then
    raise exception 'Nome inválido.';
  end if;
  update public.profiles
  set full_name = trim(p_full_name)
  where id = auth.uid();
end;
$$;

-- ------------------------------------------------------------
-- Depósitos: aprovação / rejeição (atómico)
-- ------------------------------------------------------------
create or replace function public.approve_deposit(p_deposit_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deposit public.deposits;
  v_wallet public.wallets;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;

  select * into v_deposit from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'Depósito não encontrado.'; end if;
  if v_deposit.status <> 'pending' then raise exception 'Este depósito já foi analisado.'; end if;
  if v_deposit.receipt_path is null then raise exception 'Depósito sem comprovativo.'; end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_deposit.user_id::text));
  select * into v_wallet from public.wallets where user_id = v_deposit.user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;

  update public.wallets
  set available_balance = available_balance + v_deposit.amount,
      total_deposited = total_deposited + v_deposit.amount
  where user_id = v_deposit.user_id;

  update public.deposits
  set status = 'approved', reviewer_id = auth.uid(), reviewed_at = now()
  where id = p_deposit_id;

  insert into public.transactions (user_id, type, amount, direction, balance_after, description, reference_id)
  values (v_deposit.user_id, 'deposit', v_deposit.amount, 'credit',
          v_wallet.available_balance + v_deposit.amount,
          'Depósito aprovado', v_deposit.id);

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'DEPOSIT_APPROVED', 'deposit', v_deposit.id::text,
          jsonb_build_object('amount', v_deposit.amount));
end;
$$;

create or replace function public.reject_deposit(p_deposit_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deposit public.deposits;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;

  select * into v_deposit from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'Depósito não encontrado.'; end if;
  if v_deposit.status <> 'pending' then raise exception 'Este depósito já foi analisado.'; end if;

  update public.deposits
  set status = 'rejected', reviewer_id = auth.uid(), reviewed_at = now(),
      rejection_reason = coalesce(nullif(trim(p_reason), ''), 'Comprovativo inválido.')
  where id = p_deposit_id;

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'DEPOSIT_REJECTED', 'deposit', v_deposit.id::text,
          jsonb_build_object('reason', coalesce(p_reason, '')));
end;
$$;

-- ------------------------------------------------------------
-- Levantamentos: pedido, aprovação, rejeição e pagamento
-- ------------------------------------------------------------
create or replace function public.request_withdrawal(
  p_amount bigint,
  p_method text,
  p_destination text,
  p_idempotency_key text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_wallet public.wallets;
  v_method public.payment_methods;
  v_min bigint;
  v_id uuid;
  v_name text;
begin
  if v_user_id is null then raise exception 'Não autenticado.'; end if;
  if not public.is_account_active() then raise exception 'Conta bloqueada.'; end if;
  if public.calculate_user_vip_level(v_user_id) < 2 then
    raise exception 'Apenas utilizadores VIP 2 ou superior podem solicitar levantamentos.';
  end if;
  if extract(hour from (now() at time zone 'Africa/Luanda')) <> 19 then
    raise exception 'Os levantamentos estão disponíveis apenas das 19:00 às 20:00 (hora de Angola).';
  end if;
  if p_amount is null or p_amount < 1000 then raise exception 'Valor de levantamento inválido.'; end if;
  if p_destination is null or char_length(trim(p_destination)) < 5 then
    raise exception 'Dados de recebimento inválidos.';
  end if;

  select * into v_method from public.payment_methods where key::text = p_method;
  if not found or not v_method.active then
    raise exception 'Método de recebimento indisponível.';
  end if;

  select coalesce((value->>'minWithdrawal')::bigint, 1000) into v_min
  from public.platform_settings where key = 'app';
  if p_amount < v_min then raise exception 'Valor mínimo de levantamento: % Kz.', v_min; end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_user_id::text));
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;
  if v_wallet.available_balance < p_amount then raise exception 'Saldo disponível insuficiente.'; end if;

  update public.wallets
  set available_balance = available_balance - p_amount,
      pending_withdrawal = pending_withdrawal + p_amount
  where user_id = v_user_id;

  begin
    insert into public.withdrawals (user_id, amount, method, destination, idempotency_key)
    values (
      v_user_id, p_amount, v_method.key, trim(p_destination),
      coalesce(nullif(trim(p_idempotency_key), ''), gen_random_uuid()::text)
    )
    returning id into v_id;
  exception when unique_violation then
    raise exception 'Este pedido de levantamento já foi registado.';
  end;

  insert into public.transactions (user_id, type, amount, direction, balance_after, description, reference_id)
  values (v_user_id, 'withdrawal', p_amount, 'debit',
          v_wallet.available_balance - p_amount, 'Pedido de levantamento', v_id);

  select full_name into v_name from public.profiles where id = v_user_id;
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (v_user_id, coalesce(v_name, 'Utilizador'), 'WITHDRAWAL_REQUESTED', 'withdrawal', v_id::text,
          jsonb_build_object('amount', p_amount, 'method', p_method));

  return v_id;
end;
$$;

create or replace function public.approve_withdrawal(p_withdrawal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_w public.withdrawals;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;
  select * into v_w from public.withdrawals where id = p_withdrawal_id for update;
  if not found then raise exception 'Levantamento não encontrado.'; end if;
  if v_w.status <> 'pending' then raise exception 'Este levantamento já foi analisado.'; end if;

  update public.withdrawals
  set status = 'processing', reviewer_id = auth.uid(), reviewed_at = now()
  where id = p_withdrawal_id;

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'WITHDRAWAL_APPROVED', 'withdrawal', v_w.id::text,
          jsonb_build_object('amount', v_w.amount));
end;
$$;

create or replace function public.reject_withdrawal(p_withdrawal_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_w public.withdrawals;
  v_wallet public.wallets;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;
  select * into v_w from public.withdrawals where id = p_withdrawal_id for update;
  if not found then raise exception 'Levantamento não encontrado.'; end if;
  if v_w.status <> 'pending' then raise exception 'Este levantamento já foi analisado.'; end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_w.user_id::text));
  select * into v_wallet from public.wallets where user_id = v_w.user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;

  update public.wallets
  set available_balance = available_balance + v_w.amount,
      pending_withdrawal = pending_withdrawal - v_w.amount
  where user_id = v_w.user_id;

  update public.withdrawals
  set status = 'rejected', reviewer_id = auth.uid(), reviewed_at = now(),
      rejection_reason = coalesce(nullif(trim(p_reason), ''), 'Não aprovado pela administração.')
  where id = p_withdrawal_id;

  insert into public.transactions (user_id, type, amount, direction, balance_after, description, reference_id)
  values (v_w.user_id, 'withdrawal', v_w.amount, 'credit',
          v_wallet.available_balance + v_w.amount, 'Levantamento rejeitado — valor devolvido', v_w.id);

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'WITHDRAWAL_REJECTED', 'withdrawal', v_w.id::text,
          jsonb_build_object('reason', coalesce(p_reason, '')));
end;
$$;

create or replace function public.mark_withdrawal_paid(p_withdrawal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_w public.withdrawals;
  v_wallet public.wallets;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;
  select * into v_w from public.withdrawals where id = p_withdrawal_id for update;
  if not found then raise exception 'Levantamento não encontrado.'; end if;
  if v_w.status <> 'processing' then raise exception 'Apenas levantamentos em processamento podem ser pagos.'; end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_w.user_id::text));
  select * into v_wallet from public.wallets where user_id = v_w.user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;

  update public.wallets
  set pending_withdrawal = pending_withdrawal - v_w.amount,
      total_withdrawn = total_withdrawn + v_w.amount
  where user_id = v_w.user_id;

  update public.withdrawals
  set status = 'paid', paid_at = now()
  where id = p_withdrawal_id;

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'WITHDRAWAL_PAID', 'withdrawal', v_w.id::text,
          jsonb_build_object('amount', v_w.amount));
end;
$$;

-- ------------------------------------------------------------
-- Investimentos
-- ------------------------------------------------------------
create or replace function public.invest(p_plan_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_plan public.investment_plans;
  v_wallet public.wallets;
  v_id uuid;
  v_name text;
  v_end date;
begin
  if v_user_id is null then raise exception 'Não autenticado.'; end if;
  if not public.is_account_active() then raise exception 'Conta bloqueada.'; end if;

  select * into v_plan from public.investment_plans where id = p_plan_id for share;
  if not found then raise exception 'Plano não encontrado.'; end if;
  if v_plan.status <> 'active' then raise exception 'Plano indisponível.'; end if;

  -- Verifica o nível VIP mínimo exigido pelo plano
  if public.calculate_user_vip_level(v_user_id) < coalesce(
    v_plan.required_vip_level,
    case when coalesce(v_plan.category, 'long_term') = 'short_term' then 1 else 0 end
  ) then
    raise exception 'Este plano requer nível VIP %. Faça investimentos de longo prazo para desbloquear.',
      coalesce(v_plan.required_vip_level, case when coalesce(v_plan.category, 'long_term') = 'short_term' then 1 else 0 end);
  end if;

  if exists (
    select 1 from public.investments
    where user_id = v_user_id and plan_id = p_plan_id and status = 'active'
  ) then
    raise exception 'Já existe um investimento activo neste plano.';
  end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_user_id::text));
  select * into v_wallet from public.wallets where user_id = v_user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;
  if v_wallet.available_balance < v_plan.entry_amount then
    raise exception 'Saldo disponível insuficiente.';
  end if;

  update public.wallets
  set available_balance = available_balance - v_plan.entry_amount,
      invested_balance = invested_balance + v_plan.entry_amount
  where user_id = v_user_id;

  -- Datas dinâmicas calculadas no momento do investimento
  v_end := case when v_plan.duration_days is not null
               then current_date + v_plan.duration_days
               else null end;

  insert into public.investments
    (user_id, plan_id, plan_name, amount, expected_return_pct, start_date, end_date, idempotency_key)
  values
    (v_user_id, v_plan.id, v_plan.name, v_plan.entry_amount, v_plan.expected_return_pct,
     current_date, v_end, gen_random_uuid()::text)
  returning id into v_id;

  insert into public.transactions (user_id, type, amount, direction, balance_after, description, reference_id)
  values (v_user_id, 'investment', v_plan.entry_amount, 'debit',
          v_wallet.available_balance - v_plan.entry_amount, 'Investimento — ' || v_plan.name, v_id);

  -- Actualiza estado de desbloqueio de curto prazo (nível VIP só sobe ao concluir)
  perform public.refresh_user_vip_status(v_user_id);

  select full_name into v_name from public.profiles where id = v_user_id;
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (v_user_id, coalesce(v_name, 'Utilizador'), 'INVESTMENT_CREATED', 'investment', v_id::text,
          jsonb_build_object('plan', v_plan.name, 'category', v_plan.category, 'amount', v_plan.entry_amount));

  return v_id;
end;
$$;

-- Remover versão antiga com p_earnings manual
drop function if exists public.admin_complete_investment(uuid, bigint);

create or replace function public.admin_complete_investment(
  p_investment_id uuid
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_inv public.investments;
  v_plan public.investment_plans;
  v_wallet public.wallets;
  v_earnings bigint := 0;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;

  select * into v_inv from public.investments where id = p_investment_id for update;
  if not found then raise exception 'Investimento não encontrado.'; end if;
  if v_inv.status <> 'active' then raise exception 'Investimento já concluído.'; end if;

  select * into v_plan from public.investment_plans where id = v_inv.plan_id;
  if found and v_plan.total_payout_amount is not null then
    v_earnings := greatest(0, v_plan.total_payout_amount - v_inv.amount);
  end if;

  perform pg_advisory_xact_lock(hashtext('wallet:' || v_inv.user_id::text));
  select * into v_wallet from public.wallets where user_id = v_inv.user_id for update;
  if not found then raise exception 'Carteira não encontrada.'; end if;

  update public.wallets
  set invested_balance = invested_balance - v_inv.amount,
      available_balance = available_balance + v_inv.amount + v_earnings,
      total_earned = total_earned + v_earnings
  where user_id = v_inv.user_id;

  update public.investments
  set status = 'completed', earnings = v_earnings, completed_at = now()
  where id = p_investment_id;

  insert into public.transactions (user_id, type, amount, direction, balance_after, description, reference_id)
  values (v_inv.user_id, 'investment_return', v_inv.amount + v_earnings, 'credit',
          v_wallet.available_balance + v_inv.amount + v_earnings,
          case when v_earnings > 0 then 'Investimento concluído — capital e rendimento'
               else 'Investimento concluído — capital devolvido' end, v_inv.id);

  -- Actualiza nível VIP após conclusão de investimento longo
  perform public.refresh_user_vip_status(v_inv.user_id);

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'INVESTMENT_COMPLETED', 'investment', v_inv.id::text,
          jsonb_build_object('capital', v_inv.amount, 'earnings', v_earnings));
end;
$$;

-- ------------------------------------------------------------
-- Administração: estado de utilizador
-- ------------------------------------------------------------
create or replace function public.admin_set_user_status(
  p_user_id uuid,
  p_status public.account_status
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_target public.profiles;
  v_admin_name text;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;
  if p_user_id = auth.uid() then raise exception 'Não pode bloquear a sua própria conta.'; end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then raise exception 'Utilizador não encontrado.'; end if;
  if v_target.role = 'admin' then raise exception 'Contas administrativas não podem ser alteradas aqui.'; end if;

  update public.profiles set status = p_status where id = p_user_id;

  select full_name into v_admin_name from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce(v_admin_name, 'Administrador'), 'USER_STATUS_CHANGED', 'user', p_user_id::text,
          jsonb_build_object('status', p_status::text));
end;
$$;

-- ------------------------------------------------------------
-- Consultas administrativas / equipa (agregadas no servidor)
-- ------------------------------------------------------------
create or replace function public.get_admin_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;

  return jsonb_build_object(
    'totalUsers', (select count(*) from public.profiles where role <> 'admin'),
    'activeUsers', (select count(*) from public.profiles where role <> 'admin' and status = 'active'),
    'blockedUsers', (select count(*) from public.profiles where role <> 'admin' and status = 'blocked'),
    'approvedDeposits', (select count(*) from public.deposits where status = 'approved'),
    'approvedDepositsAmount', (select coalesce(sum(amount), 0) from public.deposits where status = 'approved'),
    'pendingDeposits', (select count(*) from public.deposits where status = 'pending'),
    'pendingDepositsAmount', (select coalesce(sum(amount), 0) from public.deposits where status = 'pending'),
    'pendingWithdrawals', (select count(*) from public.withdrawals where status = 'pending'),
    'pendingWithdrawalsAmount', (select coalesce(sum(amount), 0) from public.withdrawals where status = 'pending'),
    'paidWithdrawalsAmount', (select coalesce(sum(amount), 0) from public.withdrawals where status = 'paid'),
    'totalVolume', (
      (select coalesce(sum(amount), 0) from public.deposits where status = 'approved') +
      (select coalesce(sum(amount), 0) from public.withdrawals where status = 'paid')
    ),
    'activeInvestments', (select count(*) from public.investments where status = 'active'),
    'totalInvested', (select coalesce(sum(amount), 0) from public.investments where status = 'active')
  );
end;
$$;

create or replace function public.admin_list_users(
  p_query text default '',
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_query text := lower(coalesce(trim(p_query), ''));
  v_offset integer := (greatest(p_page, 1) - 1) * greatest(p_page_size, 1);
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Sem permissão administrativa.'; end if;

  with filtered as (
    select p.id, p.full_name, p.phone, p.role, p.status, p.referral_code, p.created_at,
           coalesce(w.available_balance, 0) as available_balance,
           coalesce(w.invested_balance, 0) as invested_balance
    from public.profiles p
    left join public.wallets w on w.user_id = p.id
    where p.role <> 'admin'
      and (
        v_query = ''
        or lower(p.full_name) like '%' || v_query || '%'
        or p.phone like '%' || v_query || '%'
        or lower(p.id::text) like '%' || v_query || '%'
        or lower(p.referral_code) like '%' || v_query || '%'
      )
  ),
  page as (
    select * from filtered order by created_at desc
    limit greatest(p_page_size, 1) offset v_offset
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'fullName', f.full_name,
        'phone', f.phone,
        'role', f.role,
        'status', f.status,
        'referralCode', f.referral_code,
        'createdAt', f.created_at,
        'available', f.available_balance,
        'invested', f.invested_balance
      ) order by f.created_at desc)
      from page f
    ), '[]'::jsonb),
    'total', (select count(*) from filtered)
  )
  into v_result;

  return v_result;
end;
$$;

create or replace function public.get_team_overview()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_code text;
  v_members jsonb;
  v_stats jsonb;
begin
  if v_user_id is null then raise exception 'Não autenticado.'; end if;
  if not public.is_account_active() then raise exception 'Conta bloqueada.'; end if;

  select referral_code into v_code from public.profiles where id = v_user_id;
  if v_code is null then raise exception 'Perfil não encontrado.'; end if;

  with members as (
    select p.id, p.full_name, p.phone, r.created_at as joined_at,
           (select count(*) from public.investments i where i.user_id = p.id) as investments_count
    from public.referrals r
    join public.profiles p on p.id = r.referred_id
    where r.referrer_id = v_user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'fullName', full_name, 'phone', phone,
           'joinedAt', joined_at, 'investmentsCount', investments_count
         ) order by joined_at desc), '[]'::jsonb)
  into v_members
  from members;

  select jsonb_build_object(
    'totalMembers', (select count(*) from public.referrals where referrer_id = v_user_id),
    'activeMembers', (
      select count(*) from public.referrals r
      where r.referrer_id = v_user_id
        and exists (select 1 from public.investments i where i.user_id = r.referred_id)
    ),
    'totalInvested', (
      select coalesce(sum(w.invested_balance), 0)
      from public.referrals r join public.wallets w on w.user_id = r.referred_id
      where r.referrer_id = v_user_id
    ),
    'totalDeposited', (
      select coalesce(sum(w.total_deposited), 0)
      from public.referrals r join public.wallets w on w.user_id = r.referred_id
      where r.referrer_id = v_user_id
    )
  ) into v_stats;

  return jsonb_build_object('code', v_code, 'members', v_members, 'stats', v_stats);
end;
$$;

-- ------------------------------------------------------------
-- Storage: bucket privado de comprovativos
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('receipts', 'receipts', false, 4194304)
on conflict (id) do nothing;

create policy "receipts_user_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = 'receipts'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "receipts_user_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "receipts_admin_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipts'
    and public.is_admin()
  );

-- ------------------------------------------------------------
-- Dados iniciais (métodos e configurações)
-- ------------------------------------------------------------
insert into public.payment_methods (key, label, number, instructions, active) values
  ('multicaixa', 'Multicaixa Express', '922343453',
   'Abra a aplicação Multicaixa Express, escolha transferência e envie para o número indicado. Guarde o comprovativo.', true),
  ('paypay', 'PayPay', '958747761',
   'Envie o valor através da carteira PayPay para o número indicado e anexe o comprovativo.', true),
  ('unitel', 'Unitel Money', '', 'Método ainda não configurado pela administração.', false),
  ('iban', 'IBAN', '', 'Dados bancários ainda não configurados pela administração.', false)
on conflict (key) do nothing;

insert into public.platform_settings (key, value) values
  ('app', jsonb_build_object(
    'minDeposit', 1000,
    'minWithdrawal', 1000,
    'supportPhone', '',
    'maintenance', false,
    'maintenanceMessage', ''
  )),
  ('referral_bonus', jsonb_build_object(
    'amount', 1000,
    'trigger', 'registration'
  ))
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- View de planos disponíveis (VIP v2)
-- ------------------------------------------------------------
create or replace view public.v_available_plans as
select
  p.*,
  case
    when p.total_payout_amount is not null then greatest(0, p.total_payout_amount - p.entry_amount)
    else null
  end as profit_amount,
  case
    when coalesce(p.category, 'long_term') = 'short_term' then public.can_access_short_term(auth.uid())
    else true
  end as is_unlocked
from public.investment_plans p
where p.status = 'active';

-- ============================================================
-- IMPORTANTE — CRIAR O ADMINISTRADOR
-- 1. Registe uma conta normal na aplicação com o telefone do admin.
-- 2. Execute no SQL Editor (substitua o telefone):
--
--    update public.profiles set role = 'admin' where phone = '900000000';
--    insert into public.admin_users (user_id)
--      select id from public.profiles where phone = '900000000'
--      on conflict (user_id) do nothing;
--
-- Nunca permita que o cliente altere role ou admin_users.
-- ============================================================
