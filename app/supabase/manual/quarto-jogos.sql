-- Modo Quarto, fase 2: cartas (verdade ou desafio), dados e roleta, num telemóvel ou à distância numa sala partilhada.
-- Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código.
-- Corre depois do quarto.sql. O conteúdo (cartas e dados) vem do quarto-conteudo.local.sql, que se corre a seguir.

-- Mais tipos de conteúdo: verdades, desafios e as faces dos dados (ação e sítio do corpo).
alter table public.intimate_prompts drop constraint if exists intimate_prompts_game_check;
alter table public.intimate_prompts add constraint intimate_prompts_game_check
  check (game in ('ynm', 'truth', 'dare', 'dice_action', 'dice_place'));

-- A sala partilhada (uma só): o estado do jogo que os dois veem ao mesmo tempo, cada um no seu telemóvel.
-- Guarda só números e ids (as cartas vêm de intimate_prompts). Só os dois leem e escrevem; o guia nunca.
create table if not exists public.intimate_room (
  id smallint primary key default 1 check (id = 1),
  state jsonb not null default '{}'::jsonb check (pg_column_size(state) < 8192),
  -- Quem está na sala agora: {"<id>": "<quando entrou>"}.
  present jsonb not null default '{}'::jsonb check (pg_column_size(present) < 1024),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.intimate_room enable row level security;
drop policy if exists "quarto sala: ler" on public.intimate_room;
drop policy if exists "quarto sala: criar" on public.intimate_room;
drop policy if exists "quarto sala: mudar" on public.intimate_room;
create policy "quarto sala: ler" on public.intimate_room for select to authenticated using (public.intimate_member((select auth.uid())));
create policy "quarto sala: criar" on public.intimate_room for insert to authenticated with check (public.intimate_member((select auth.uid())));
create policy "quarto sala: mudar" on public.intimate_room for update to authenticated
  using (public.intimate_member((select auth.uid()))) with check (public.intimate_member((select auth.uid())));

insert into public.intimate_room (id) values (1) on conflict (id) do nothing;

-- Entrar e sair da sala: junta-se ou tira-se a pessoa de "present" sem mexer no resto.
create or replace function public.intimate_room_presence(p_in boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if not public.intimate_member(v_me) then
    raise exception 'sem acesso';
  end if;
  insert into public.intimate_room (id) values (1) on conflict (id) do nothing;
  update public.intimate_room
    set present = case when p_in then present || jsonb_build_object(v_me::text, now()) else present - v_me::text end
    where id = 1;
end;
$$;
revoke execute on function public.intimate_room_presence(boolean) from public, anon;
grant execute on function public.intimate_room_presence(boolean) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'intimate_room') then
    alter publication supabase_realtime add table public.intimate_room;
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261221100000', 'intimate_games') on conflict (version) do nothing;
