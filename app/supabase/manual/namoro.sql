-- Definições dos dois (por agora, o dia em que começaram a namorar). Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o guia-tudo.sql (esta tabela usa a função is_guide). Depois, no dia certo, marca a data com:
--   insert into public.couple_settings (key, value) values ('dating_since', '2026-12-05') on conflict (key) do update set value = excluded.value;
-- (troca pela data). A página Nós passa a contar os dias de namoro a partir dela, e o dia dessa data é o dia 1.

-- Definições dos dois que não são de uma pessoa só, por agora a data em que começaram a namorar ("dating_since": "2026-12-05").
-- Qualquer um dos dois lê; ninguém escreve pela app (só quem corre SQL): é uma data que se marca uma vez. A conta do guia
-- (só para o puzzle) não vê nada disto.

create table if not exists public.couple_settings (
  key text primary key check (char_length(key) between 1 and 40),
  value text not null check (char_length(value) <= 200)
);

alter table public.couple_settings enable row level security;

drop policy if exists "couple_settings: ler" on public.couple_settings;
create policy "couple_settings: ler" on public.couple_settings for select to authenticated using (true);

drop policy if exists "guia: sem acesso" on public.couple_settings;
create policy "guia: sem acesso" on public.couple_settings as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

insert into supabase_migrations.schema_migrations (version, name) values ('20261206100000', 'couple_settings') on conflict (version) do nothing;
