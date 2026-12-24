-- ============================================================
-- KAPITAL — Promover um utilizador a administrador
--
-- 1. Registe primeiro a conta do administrador na aplicação.
-- 2. Substitua o telefone abaixo pelo número usado no registo.
-- 3. Execute este ficheiro no SQL Editor do Supabase.
--
-- O papel só é reconhecido quando existem AMBOS os registos:
-- profiles.role = 'admin' e uma linha em admin_users.
-- ============================================================

update public.profiles
set role = 'admin'
where phone = '+244 998 094 937';          -- <-- substituir

insert into public.admin_users (user_id)
select id
from public.profiles
where phone = '+244 998 094 937'           -- <-- substituir
on conflict (user_id) do nothing;

-- Verificação:
-- select p.phone, p.role, au.user_id
-- from public.profiles p
-- left join public.admin_users au on au.user_id = p.id
-- where p.role = 'admin';
