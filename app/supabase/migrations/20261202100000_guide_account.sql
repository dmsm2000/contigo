-- Conta do guia: uma terceira conta que só serve para o puzzle. Ao entrar, a app abre o guia em vez da app dos dois.
-- A conta não vê nada dos dois (nem as viagens, nem os ficheiros, nem os perfis) e os dois também não veem o perfil dela.
-- Marcar uma conta como guia faz-se à mão (ver supabase/manual/conta-guia.sql): ninguém o consegue mudar pela app.

create table public.guide_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.guide_accounts enable row level security;

-- Cada conta só vê se é ela própria um guia. Sem políticas de escrita: só o dono da base de dados marca contas.
create policy "guide_accounts: ler a minha" on public.guide_accounts for select to authenticated using (user_id = (select auth.uid()));

create function public.is_guide(p_user uuid)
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
drop policy "profiles are visible to signed-in users" on public.profiles;
create policy "profiles are visible to signed-in users"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or (not public.is_guide((select auth.uid())) and not public.is_guide(id))
  );

-- Em todas as outras tabelas, o guia fica de fora: uma política restritiva soma-se às que já existem e tem de passar também.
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
