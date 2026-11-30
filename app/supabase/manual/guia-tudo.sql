-- TUDO o que o guia precisa, numa só corrida (a conta do guia, as pistas do ecrã de entrada e o puzzle), pela ordem certa.
-- Junta o conta-guia.sql, o pistas-do-guia.sql e o guia-puzzle.sql: se mudares um deles, volta a juntar.
-- Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run. O conteúdo do puzzle corre-se depois, à parte.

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


-- O puzzle do guia (passos, respostas no servidor, progresso). Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o conta-guia.sql e o pistas-do-guia.sql (ou corre só o guia-tudo.sql, que junta os três). O conteúdo do
-- puzzle escreve-se à parte (guide-content.example.sql).

-- O puzzle do guia: passos com respostas que só o servidor conhece. O conteúdo (perguntas, respostas, textos) vive nestas
-- tabelas, que ninguém lê diretamente (sem políticas): a conta do guia só chega a elas pelas funções abaixo, e estas só
-- devolvem o passo de agora, nunca as respostas. O progresso fica guardado por conta, para se poder sair e voltar.
-- O conteúdo escreve-se à parte, num ficheiro que não vai para o repositório (ver supabase/guide-content.example.sql).

create table if not exists public.guide_steps (
  position smallint primary key check (position >= 1),
  -- photo: foto que se revela com os erros + resposta escrita; text: resposta escrita; choice: escolher uma de várias;
  -- safe: código de dígitos;
  -- order: cartões por ordem; hold: pousar o dedo e manter; word: a palavra final; tap: só um toque; song: uma música
  -- do Spotify; celebrate: o fim.
  kind text not null check (kind in ('photo', 'text', 'choice', 'safe', 'order', 'hold', 'word', 'tap', 'song', 'celebrate')),
  title text not null default '',
  prompt text not null default '',
  -- O que o ecrã precisa de mostrar (imagem, cartões, texto do botão…). Nunca a resposta.
  payload jsonb not null default '{}'::jsonb,
  -- text/photo/choice/word: lista de respostas aceites; safe: o código; order: a lista de ids de cartões pela ordem certa.
  answer jsonb,
  -- A letra que se acende ao resolver o passo (a fila de letras do topo).
  letter text check (letter is null or char_length(letter) = 1),
  -- [{"after": 2, "text": "…"}]: a pista aparece a partir deste número de erros no passo.
  hints jsonb not null default '[]'::jsonb
);

create table if not exists public.guide_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  step smallint not null default 1,
  fails smallint not null default 0,
  updated_at timestamptz not null default now()
);

-- Definições à parte (por agora, o código para saltar um passo se algo correr mal).
create table if not exists public.guide_settings (
  key text primary key,
  value text not null
);

-- Quem já tinha a tabela sem o tipo "choice": põe-se a regra nova.
alter table public.guide_steps drop constraint if exists guide_steps_kind_check;
alter table public.guide_steps add constraint guide_steps_kind_check
  check (kind in ('photo', 'text', 'choice', 'safe', 'order', 'hold', 'word', 'tap', 'song', 'celebrate'));

alter table public.guide_steps enable row level security;
alter table public.guide_progress enable row level security;
alter table public.guide_settings enable row level security;

-- "Aguia", "águia" e "AGUIA " são a mesma resposta: sem acentos, sem pontuação, em minúsculas.
create or replace function public.guide_norm(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    translate(lower(coalesce(p, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]', '', 'g');
$$;

-- O estado de agora: o passo, as letras já acesas e a pista que já se pode ver. Nunca devolve respostas.
create or replace function public.guide_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_prog public.guide_progress;
  v_step public.guide_steps;
  v_letters jsonb;
  v_slots integer;
  v_hint text;
begin
  if v_user is null or not public.is_guide(v_user) then
    raise exception 'not a guide account' using errcode = '42501';
  end if;
  insert into public.guide_progress (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_prog from public.guide_progress where user_id = v_user;
  select * into v_step from public.guide_steps where position = v_prog.step;
  select count(*) into v_slots from public.guide_steps where letter is not null;
  select coalesce(jsonb_agg(letter order by position), '[]'::jsonb) into v_letters
    from public.guide_steps where letter is not null and position < v_prog.step;
  select h ->> 'text' into v_hint
    from jsonb_array_elements(coalesce(v_step.hints, '[]'::jsonb)) h
    where (h ->> 'after')::integer <= v_prog.fails
    order by (h ->> 'after')::integer desc
    limit 1;
  return jsonb_build_object(
    'step', v_prog.step,
    'kind', v_step.kind,
    'title', v_step.title,
    'prompt', v_step.prompt,
    'payload', coalesce(v_step.payload, '{}'::jsonb),
    'hint', v_hint,
    'fails', v_prog.fails,
    'letters', v_letters,
    'slots', v_slots,
    'total', (select count(*) from public.guide_steps)
  );
end;
$$;

-- Uma resposta ao passo de agora. Certa: passa ao seguinte. Errada: conta o erro (as pistas vêm com os erros).
-- Devolve o novo estado e `correct`.
create or replace function public.guide_answer(p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_prog public.guide_progress;
  v_step public.guide_steps;
  v_ok boolean := false;
  v_text text;
begin
  if v_user is null or not public.is_guide(v_user) then
    raise exception 'not a guide account' using errcode = '42501';
  end if;
  insert into public.guide_progress (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_prog from public.guide_progress where user_id = v_user for update;
  select * into v_step from public.guide_steps where position = v_prog.step;
  if v_step.kind is null or v_step.kind in ('hold', 'tap', 'song', 'celebrate') then
    raise exception 'this step takes no answer' using errcode = '22023';
  end if;

  if v_step.kind = 'order' then
    v_ok := jsonb_typeof(p_answer) = 'array' and p_answer = v_step.answer;
  elsif v_step.kind = 'safe' then
    v_text := regexp_replace(left(coalesce(p_answer #>> '{}', ''), 40), '[^0-9]', '', 'g');
    v_ok := v_text = (v_step.answer #>> '{}');
  else
    v_text := public.guide_norm(left(coalesce(p_answer #>> '{}', ''), 200));
    v_ok := v_text <> '' and exists (
      select 1 from jsonb_array_elements_text(v_step.answer) a where public.guide_norm(a) = v_text
    );
  end if;

  if v_ok then
    update public.guide_progress set step = step + 1, fails = 0, updated_at = now() where user_id = v_user;
  else
    update public.guide_progress set fails = least(fails + 1, 100), updated_at = now() where user_id = v_user;
  end if;
  return public.guide_state() || jsonb_build_object('correct', v_ok);
end;
$$;

-- Passa ao passo seguinte nos passos que só pedem um toque (ou o dedo mantido).
create or replace function public.guide_advance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_prog public.guide_progress;
  v_kind text;
begin
  if v_user is null or not public.is_guide(v_user) then
    raise exception 'not a guide account' using errcode = '42501';
  end if;
  insert into public.guide_progress (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_prog from public.guide_progress where user_id = v_user for update;
  select kind into v_kind from public.guide_steps where position = v_prog.step;
  if v_kind is null or v_kind not in ('hold', 'tap', 'song') then
    raise exception 'this step must be answered' using errcode = '22023';
  end if;
  update public.guide_progress set step = step + 1, fails = 0, updated_at = now() where user_id = v_user;
  return public.guide_state();
end;
$$;

-- Salta o passo de agora com o código que só tu sabes (se algo correr mal na noite). Sem código definido, não salta.
create or replace function public.guide_skip(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_prog public.guide_progress;
  v_code text;
  v_kind text;
begin
  if v_user is null or not public.is_guide(v_user) then
    raise exception 'not a guide account' using errcode = '42501';
  end if;
  select value into v_code from public.guide_settings where key = 'skip_code';
  if v_code is null or public.guide_norm(p_code) <> public.guide_norm(v_code) then
    return public.guide_state() || jsonb_build_object('skipped', false);
  end if;
  insert into public.guide_progress (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_prog from public.guide_progress where user_id = v_user for update;
  select kind into v_kind from public.guide_steps where position = v_prog.step;
  if v_kind is not null and v_kind <> 'celebrate' then
    update public.guide_progress set step = step + 1, fails = 0, updated_at = now() where user_id = v_user;
  end if;
  return public.guide_state() || jsonb_build_object('skipped', true);
end;
$$;

-- No fim do puzzle (o ecrã final) volta-se sempre ao princípio: serve para recomeçar e para ensaiar. Antes do fim não.
create or replace function public.guide_restart()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_prog public.guide_progress;
  v_kind text;
begin
  if v_user is null or not public.is_guide(v_user) then
    raise exception 'not a guide account' using errcode = '42501';
  end if;
  insert into public.guide_progress (user_id) values (v_user) on conflict (user_id) do nothing;
  select * into v_prog from public.guide_progress where user_id = v_user for update;
  select kind into v_kind from public.guide_steps where position = v_prog.step;
  if v_kind is not null and v_kind <> 'celebrate' then
    raise exception 'the puzzle can only restart at its end' using errcode = '22023';
  end if;
  update public.guide_progress set step = 1, fails = 0, updated_at = now() where user_id = v_user;
  return public.guide_state();
end;
$$;

revoke execute on function public.guide_state() from public, anon;
revoke execute on function public.guide_answer(jsonb) from public, anon;
revoke execute on function public.guide_advance() from public, anon;
revoke execute on function public.guide_skip(text) from public, anon;
revoke execute on function public.guide_restart() from public, anon;
grant execute on function public.guide_state() to authenticated;
grant execute on function public.guide_answer(jsonb) to authenticated;
grant execute on function public.guide_advance() to authenticated;
grant execute on function public.guide_skip(text) to authenticated;
grant execute on function public.guide_restart() to authenticated;

-- As imagens do puzzle (a foto que se revela, as dos cartões) ficam num bucket só do guia.
insert into storage.buckets (id, name, public) values ('guide', 'guide', false) on conflict (id) do nothing;

drop policy if exists "guia: ler imagens" on storage.objects;
create policy "guia: ler imagens" on storage.objects for select to authenticated
  using (bucket_id = 'guide' and public.is_guide((select auth.uid())));

insert into supabase_migrations.schema_migrations (version, name) values ('20261205100000', 'guide_puzzle') on conflict (version) do nothing;
