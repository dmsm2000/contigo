-- Tarefas: o quadro dos dois (ideia, por fazer, em curso, feita), com quem trata de cada uma, prazo, passos e ligação a uma
-- viagem ou encontro. Substitui as Ideias, que passam para o quadro. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código. Corre depois do guia-tudo.sql (is_guide).

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text check (details is null or char_length(details) <= 1000),
  -- idea: uma ideia; todo: por fazer; doing: em curso; done: feita.
  status text not null default 'todo' check (status in ('idea', 'todo', 'doing', 'done')),
  -- De quem é: vazio = por decidir, um = essa pessoa, dois = os dois.
  assignees uuid[] not null default '{}' check (cardinality(assignees) <= 2),
  due_date date,
  trip_id uuid references public.trips (id) on delete set null,
  meeting_id uuid references public.meetings (id) on delete set null,
  -- Os passos: [{"text": "...", "done": false}].
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) <= 30),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  constraint tasks_one_link check (trip_id is null or meeting_id is null)
);

create index if not exists tasks_status_idx on public.tasks (status);

-- Quem criou não muda; quando e por quem foi mexida, e quando ficou feita, escreve-os a base de dados.
create or replace function public.tasks_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.created_by is distinct from old.created_by and new.created_by is not null then
      raise exception 'Uma tarefa não muda de quem a criou.';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;
  if new.status <> 'done' then
    new.done_at := null;
  elsif new.done_at is null then
    new.done_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists tasks_guard on public.tasks;
create trigger tasks_guard before insert or update on public.tasks for each row execute function public.tasks_guard();

alter table public.tasks enable row level security;
-- O quadro é dos dois: ambos leem, criam, mudam e apagam.
drop policy if exists "tarefas: ler" on public.tasks;
create policy "tarefas: ler" on public.tasks for select to authenticated using (true);
drop policy if exists "tarefas: criar" on public.tasks;
create policy "tarefas: criar" on public.tasks for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "tarefas: mudar" on public.tasks;
create policy "tarefas: mudar" on public.tasks for update to authenticated using (true) with check (true);
drop policy if exists "tarefas: apagar" on public.tasks;
create policy "tarefas: apagar" on public.tasks for delete to authenticated using (true);

drop policy if exists "guia: sem acesso" on public.tasks;
create policy "guia: sem acesso" on public.tasks as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks') then
    alter publication supabase_realtime add table public.tasks;
  end if;
end;
$$;

-- As ideias que já existem passam para o quadro (cada uma só uma vez). A tabela antiga fica como está, por segurança.
alter table public.ideas add column if not exists moved_at timestamptz;

insert into public.tasks (created_by, title, details, status, created_at, updated_at, done_at)
select
  i.user_id,
  btrim(left(t.first_line, 120), E' \t\r'),
  -- A primeira linha é o título; o resto vai para as notas (se o título não couber, vai o texto todo).
  case
    when char_length(t.first_line) > 120 then t.full_text
    else nullif(btrim(substr(t.full_text, strpos(t.full_text || E'\n', E'\n') + 1), E' \t\r\n'), '')
  end,
  case i.status when 'open' then 'idea' when 'planned' then 'todo' else 'done' end,
  i.created_at,
  i.updated_at,
  case when i.status = 'done' then i.updated_at end
from public.ideas i
cross join lateral (
  select
    btrim(i.body, E' \t\r\n') as full_text,
    btrim(split_part(btrim(i.body, E' \t\r\n'), E'\n', 1), E' \t\r') as first_line
) t
where i.moved_at is null;

update public.ideas set moved_at = now() where moved_at is null;

insert into supabase_migrations.schema_migrations (version, name) values ('20261218100000', 'tasks') on conflict (version) do nothing;
