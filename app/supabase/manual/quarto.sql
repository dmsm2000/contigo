-- Modo Quarto: um canto só dos dois, atrás de um PIN, com jogos para o quarto. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código. Corre depois do guia-tudo.sql (is_guide).
-- O conteúdo (as perguntas) não está aqui nem no GitHub: vem do quarto-conteudo.local.sql, que se corre a seguir.
--
-- O PIN guarda-se cifrado e só se confirma pela base de dados. As respostas do "Sim, Não, Talvez" nunca se leem
-- diretamente: só se sabe o que cada um já respondeu e as coincidências. Um "não" nunca chega ao outro.

create extension if not exists pgcrypto with schema extensions;

-- Um dos dois do casal (nunca o guia).
create or replace function public.intimate_member(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null
     and exists (select 1 from public.profiles where id = p_user)
     and not public.is_guide(p_user);
$$;
revoke execute on function public.intimate_member(uuid) from public, anon;
grant execute on function public.intimate_member(uuid) to authenticated;

-- O PIN (uma linha só). Sem políticas: ninguém lê isto, só as funções abaixo.
create table if not exists public.intimate_settings (
  id smallint primary key default 1 check (id = 1),
  pin_hash text,
  failed_attempts smallint not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.intimate_settings enable row level security;

-- As perguntas e desafios. Os dois leem; escrevem-se pelo SQL (o conteúdo não vai para o GitHub).
create table if not exists public.intimate_prompts (
  id uuid primary key default gen_random_uuid(),
  game text not null default 'ynm' check (game in ('ynm')),
  -- 1: suave · 2: picante · 3: ousado
  level smallint not null check (level between 1 and 3),
  position integer not null default 0,
  text_pt text not null check (char_length(text_pt) between 1 and 200),
  text_es text check (char_length(text_es) <= 200),
  text_en text check (char_length(text_en) <= 200),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists intimate_prompts_text on public.intimate_prompts (game, text_pt);
alter table public.intimate_prompts enable row level security;
drop policy if exists "quarto: ler" on public.intimate_prompts;
create policy "quarto: ler" on public.intimate_prompts for select to authenticated using (public.intimate_member((select auth.uid())));

-- As respostas. Sem políticas: só pelas funções, para o "não" ficar secreto.
create table if not exists public.intimate_answers (
  prompt_id uuid not null references public.intimate_prompts (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  answer text not null check (answer in ('yes', 'maybe', 'no')),
  answered_at timestamptz not null default now(),
  primary key (prompt_id, person)
);
alter table public.intimate_answers enable row level security;

create or replace function public.intimate_has_pin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  return exists (select 1 from public.intimate_settings where pin_hash is not null);
end;
$$;

-- Criar o PIN (a primeira vez) ou mudá-lo (com o atual). De 4 a 8 algarismos.
create or replace function public.intimate_set_pin(p_pin text, p_current text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  if p_pin !~ '^[0-9]{4,8}$' then
    raise exception 'O PIN tem de ter de 4 a 8 algarismos.';
  end if;
  select pin_hash into v_hash from public.intimate_settings where id = 1;
  if v_hash is not null and (p_current is null or extensions.crypt(p_current, v_hash) <> v_hash) then
    raise exception 'PIN atual errado.';
  end if;
  insert into public.intimate_settings (id, pin_hash, failed_attempts, locked_until, updated_at)
  values (1, extensions.crypt(p_pin, extensions.gen_salt('bf')), 0, null, now())
  on conflict (id) do update set pin_hash = excluded.pin_hash, failed_attempts = 0, locked_until = null, updated_at = now();
end;
$$;

-- Confere o PIN. Ao fim de 5 erros seguidos, fica fechado 5 minutos.
-- Devolve 'ok', 'wrong' ou 'locked'.
create or replace function public.intimate_check_pin(p_pin text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.intimate_settings;
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  select * into s from public.intimate_settings where id = 1 for update;
  if s.pin_hash is null then
    return 'wrong';
  end if;
  if s.locked_until is not null and s.locked_until > now() then
    return 'locked';
  end if;
  if extensions.crypt(coalesce(p_pin, ''), s.pin_hash) = s.pin_hash then
    update public.intimate_settings set failed_attempts = 0, locked_until = null where id = 1;
    return 'ok';
  end if;
  update public.intimate_settings
    set failed_attempts = case when s.failed_attempts + 1 >= 5 then 0 else s.failed_attempts + 1 end,
        locked_until = case when s.failed_attempts + 1 >= 5 then now() + interval '5 minutes' else null end
    where id = 1;
  return case when s.failed_attempts + 1 >= 5 then 'locked' else 'wrong' end;
end;
$$;

-- Responder (por mim, ou pelo outro quando jogamos no mesmo telemóvel).
create or replace function public.intimate_answer(p_prompt uuid, p_person uuid, p_answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) or not public.intimate_member(p_person) then
    raise exception 'sem acesso';
  end if;
  insert into public.intimate_answers (prompt_id, person, answer) values (p_prompt, p_person, p_answer)
  on conflict (prompt_id, person) do update set answer = excluded.answer, answered_at = now();
end;
$$;

-- O que cada um já respondeu (sem dizer o quê).
create or replace function public.intimate_progress()
returns table (prompt_id uuid, person uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  return query select a.prompt_id, a.person from public.intimate_answers a;
end;
$$;

-- As coincidências: as perguntas em que os dois responderam e nenhum disse que não. 'yes' se os dois disseram que sim.
create or replace function public.intimate_matches()
returns table (prompt_id uuid, together text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  return query
    select a.prompt_id, case when bool_and(a.answer = 'yes') then 'yes' else 'maybe' end
    from public.intimate_answers a
    where public.intimate_member(a.person)
    group by a.prompt_id
    having count(*) >= 2 and bool_and(a.answer <> 'no');
end;
$$;

-- Começar de novo: apaga as respostas de uma pessoa.
create or replace function public.intimate_reset(p_person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.intimate_member(auth.uid()) or not public.intimate_member(p_person) then
    raise exception 'sem acesso';
  end if;
  delete from public.intimate_answers where person = p_person;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'intimate_has_pin()', 'intimate_set_pin(text, text)', 'intimate_check_pin(text)',
    'intimate_answer(uuid, uuid, text)', 'intimate_progress()', 'intimate_matches()', 'intimate_reset(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261220100000', 'intimate') on conflict (version) do nothing;
