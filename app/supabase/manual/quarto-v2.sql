-- Modo Quarto, versão 2: Verdade ou Consequência e Dados (Carícias e Posições), com cartas escritas por vocês.
-- Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código.
-- Corre depois do quarto.sql e do quarto-jogos.sql. A seguir, corre outra vez o quarto-conteudo.local.sql (conteúdo novo).
--
-- O "Sim, Não, Talvez" e a roleta saem da app; o que já estava guardado fica como está, sem uso.

alter table public.intimate_prompts add column if not exists seconds smallint check (seconds between 5 and 900);
alter table public.intimate_prompts add column if not exists note_pt text check (char_length(note_pt) <= 200);
alter table public.intimate_prompts add column if not exists note_es text check (char_length(note_es) <= 200);
alter table public.intimate_prompts add column if not exists note_en text check (char_length(note_en) <= 200);
-- Onde faz sentido: os dois juntos, à distância (em videochamada), ou nos dois casos.
alter table public.intimate_prompts add column if not exists mode text not null default 'both' check (mode in ('both', 'together', 'far'));
-- As cartas escritas por um dos dois (as outras vêm do SQL e não têm autor).
alter table public.intimate_prompts add column if not exists author uuid references auth.users (id) on delete cascade;

alter table public.intimate_prompts drop constraint if exists intimate_prompts_game_check;
alter table public.intimate_prompts add constraint intimate_prompts_game_check
  check (game in ('ynm', 'truth', 'dare', 'dice_action', 'dice_place', 'dice_position', 'penalty'));

-- Escrever uma carta (verdade ou consequência). Só se escreve em nome próprio.
create or replace function public.intimate_card_add(p_game text, p_level integer, p_text text, p_seconds integer default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_text text := btrim(coalesce(p_text, ''));
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  if p_game not in ('truth', 'dare') or p_level not between 1 and 3 then
    raise exception 'Carta inválida.';
  end if;
  if char_length(v_text) not between 3 and 200 then
    raise exception 'A carta tem de ter entre 3 e 200 letras.';
  end if;
  if p_seconds is not null and p_seconds not between 5 and 900 then
    raise exception 'Tempo inválido.';
  end if;
  if (select count(*) from public.intimate_prompts where author = auth.uid()) >= 300 then
    raise exception 'Já há cartas a mais.';
  end if;
  insert into public.intimate_prompts (game, level, position, text_pt, seconds, author)
  values (p_game, p_level, 10000, v_text, case when p_game = 'dare' then p_seconds end, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.intimate_card_add(text, integer, text, integer) from public, anon;
grant execute on function public.intimate_card_add(text, integer, text, integer) to authenticated;

-- Apagar uma carta: só quem a escreveu.
create or replace function public.intimate_card_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  delete from public.intimate_prompts where id = p_id and author = auth.uid();
end;
$$;
revoke execute on function public.intimate_card_delete(uuid) from public, anon;
grant execute on function public.intimate_card_delete(uuid) to authenticated;

-- Um jogo antigo (roleta, versão 1) fecha-se.
update public.intimate_room set state = '{}'::jsonb where coalesce((state ->> 'v')::int, 0) < 2;

insert into supabase_migrations.schema_migrations (version, name) values ('20261223100000', 'intimate_v2') on conflict (version) do nothing;
