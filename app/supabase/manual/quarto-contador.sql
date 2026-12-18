-- Modo Quarto: o contador ("no dia X, Y vezes") e o recorde. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código. Corre depois do quarto.sql.
--
-- Uma linha por dia, partilhada pelos dois. Muda-se só pela função (somar ou tirar uma), para os dois poderem carregar ao
-- mesmo tempo sem se perder nenhuma. O guia nunca vê.

create table if not exists public.intimate_log (
  day date primary key,
  times smallint not null default 0 check (times between 0 and 50),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.intimate_log enable row level security;
drop policy if exists "quarto contador: ler" on public.intimate_log;
create policy "quarto contador: ler" on public.intimate_log for select to authenticated using (public.intimate_member((select auth.uid())));

-- Soma (ou tira, com -1) num dia e devolve quantas ficaram. Um dia que volta a zero desaparece.
create or replace function public.intimate_log_add(p_day date, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_times integer;
begin
  if not public.intimate_member(auth.uid()) then
    raise exception 'sem acesso';
  end if;
  if p_delta not in (-1, 1) then
    raise exception 'Só se soma ou tira uma de cada vez.';
  end if;
  if p_day > current_date + 1 or p_day < date '2000-01-01' then
    raise exception 'Dia fora do contador.';
  end if;
  insert into public.intimate_log as l (day, times, updated_by, updated_at)
  values (p_day, greatest(p_delta, 0), auth.uid(), now())
  on conflict (day) do update
    set times = least(50, greatest(0, l.times + p_delta)), updated_by = auth.uid(), updated_at = now()
  returning times into v_times;
  if v_times = 0 then
    delete from public.intimate_log where day = p_day;
  end if;
  return v_times;
end;
$$;
revoke execute on function public.intimate_log_add(date, integer) from public, anon;
grant execute on function public.intimate_log_add(date, integer) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'intimate_log') then
    alter publication supabase_realtime add table public.intimate_log;
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261222100000', 'intimate_log') on conflict (version) do nothing;
