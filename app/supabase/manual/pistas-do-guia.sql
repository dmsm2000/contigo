-- Pistas e entrada da conta do guia. Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o conta-guia.sql. Para mudar uma pista, muda o texto abaixo e volta a correr.

create table if not exists public.guide_login_hints (
  -- A pista aparece a partir deste número de tentativas falhadas (0 = logo ao escrever o email).
  min_fails smallint primary key check (min_fails >= 0),
  text text not null check (char_length(text) between 1 and 200)
);

-- Ninguém a lê diretamente: só a função abaixo.
alter table public.guide_login_hints enable row level security;

insert into public.guide_login_hints (min_fails, text) values
  (0, 'O que sentes por mim? (1 palavra)'),
  (2, 'Pensa no próximo nível...')
on conflict (min_fails) do update set text = excluded.text;

create or replace function public.guide_login_hint(p_email text, p_fails integer)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select h.text
  from public.guide_login_hints h
  where exists (
      select 1
      from public.guide_accounts g
      join auth.users u on u.id = g.user_id
      where lower(u.email) = lower(btrim(p_email))
    )
    and h.min_fails <= greatest(coalesce(p_fails, 0), 0)
  order by h.min_fails desc
  limit 1;
$$;

-- Chama-se antes de entrar, por isso também o anónimo.
revoke execute on function public.guide_login_hint(text, integer) from public;
grant execute on function public.guide_login_hint(text, integer) to anon, authenticated;

-- Diz se um email é o da conta do guia: o ecrã de entrada completa a palavra-passe curta do guia antes de entrar.
create or replace function public.is_guide_email(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.guide_accounts g
    join auth.users u on u.id = g.user_id
    where lower(u.email) = lower(btrim(p_email))
  );
$$;

revoke execute on function public.is_guide_email(text) from public;
grant execute on function public.is_guide_email(text) to anon, authenticated;

insert into supabase_migrations.schema_migrations (version, name) values ('20261204100000', 'guide_login_email') on conflict (version) do nothing;

insert into supabase_migrations.schema_migrations (version, name) values ('20261203100000', 'guide_login_hint') on conflict (version) do nothing;
