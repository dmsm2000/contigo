-- Conta do guia (a terceira conta, só para o puzzle). Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
--
-- Depois de correr isto:
--   1. Cria a conta em Authentication > Users > Add user (email e palavra-passe, com "Auto Confirm User" ligado).
--   2. Marca-a como guia, trocando o email abaixo, e corre só esta linha:
--        insert into public.guide_accounts (user_id) select id from auth.users where email = 'EMAIL-DA-CONTA' on conflict do nothing;
--   Esta conta é sempre o guia: não há forma de voltar à app normal (nem pela app, nem por política).

create table if not exists public.guide_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.guide_accounts enable row level security;

drop policy if exists "guide_accounts: ler a minha" on public.guide_accounts;
create policy "guide_accounts: ler a minha" on public.guide_accounts for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_guide(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.guide_accounts where user_id = p_user);
$$;

revoke execute on function public.is_guide(uuid) from public, anon;
grant execute on function public.is_guide(uuid) to authenticated;

-- Os perfis: os dois veem os dois (e não veem o do guia); o guia só vê o seu.
drop policy if exists "profiles are visible to signed-in users" on public.profiles;
create policy "profiles are visible to signed-in users"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or (not public.is_guide((select auth.uid())) and not public.is_guide(id))
  );

-- Em todas as outras tabelas, o guia fica de fora.
do $$
declare
  t text;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and rowsecurity and tablename not in ('guide_accounts', 'profiles')
  loop
    execute format('drop policy if exists "guia: sem acesso" on public.%I', t);
    execute format(
      'create policy "guia: sem acesso" on public.%I as restrictive for all to authenticated using (not public.is_guide((select auth.uid()))) with check (not public.is_guide((select auth.uid())))',
      t
    );
  end loop;
end $$;

-- Nos ficheiros também, a não ser num bucket "guide" (para as imagens do puzzle, quando existirem).
drop policy if exists "guia: sem acesso" on storage.objects;
create policy "guia: sem acesso" on storage.objects as restrictive for all to authenticated
  using (bucket_id = 'guide' or not public.is_guide((select auth.uid())))
  with check (bucket_id = 'guide' or not public.is_guide((select auth.uid())));

insert into supabase_migrations.schema_migrations (version, name) values ('20261202100000', 'guide_account') on conflict (version) do nothing;
