-- O Coqueiro: o mealheiro dos dois para a casa, à parte do dinheiro das viagens. Movimentos (positivo = pôr, negativo =
-- tirar) e um objetivo, que é um só para os dois. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run, ANTES de publicar o código. Corre depois do novidades.sql e do conta-guia.sql.
create table if not exists public.house_savings (
  id uuid primary key default gen_random_uuid(),
  amount numeric(10, 2) not null check (amount <> 0 and abs(amount) <= 100000),
  made_on date not null default current_date,
  note text check (char_length(note) <= 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index if not exists house_savings_made_on_idx on public.house_savings (made_on);

create table if not exists public.house_goal (
  id smallint primary key default 1 check (id = 1),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 5000000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

drop trigger if exists house_savings_touch on public.house_savings;
create trigger house_savings_touch before update on public.house_savings for each row execute function public.set_updated_at();
drop trigger if exists house_goal_touch on public.house_goal;
create trigger house_goal_touch before update on public.house_goal for each row execute function public.set_updated_at();

-- Os dois leem, corrigem e apagam; cada um só regista em seu nome, e a conta do guia fica de fora.
alter table public.house_savings enable row level security;
alter table public.house_goal enable row level security;
revoke all on public.house_savings, public.house_goal from anon;
grant select, insert, delete on public.house_savings to authenticated;
grant select, insert, update, delete on public.house_goal to authenticated;
-- Quem pôs não se muda ao corrigir: só o valor, o dia e a nota.
revoke update on public.house_savings from authenticated;
grant update (amount, made_on, note) on public.house_savings to authenticated;

drop policy if exists "coqueiro: ler" on public.house_savings;
drop policy if exists "coqueiro: criar" on public.house_savings;
drop policy if exists "coqueiro: editar" on public.house_savings;
drop policy if exists "coqueiro: apagar" on public.house_savings;
drop policy if exists "guia: sem acesso" on public.house_savings;
create policy "coqueiro: ler" on public.house_savings for select to authenticated using (true);
create policy "coqueiro: criar" on public.house_savings for insert to authenticated with check (created_by = (select auth.uid()));
create policy "coqueiro: editar" on public.house_savings for update to authenticated using (true) with check (true);
create policy "coqueiro: apagar" on public.house_savings for delete to authenticated using (true);
create policy "guia: sem acesso" on public.house_savings as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid()))) with check (not public.is_guide((select auth.uid())));

drop policy if exists "objetivo da casa: tudo" on public.house_goal;
drop policy if exists "guia: sem acesso" on public.house_goal;
create policy "objetivo da casa: tudo" on public.house_goal for all to authenticated using (true) with check (true);
create policy "guia: sem acesso" on public.house_goal as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid()))) with check (not public.is_guide((select auth.uid())));

-- Novidades (e daí o aviso no telemóvel): quando se põe e quando se tira. Apagar o movimento apaga a novidade.
create or replace function public.log_house_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.activity where kind in ('house_in', 'house_out') and data->>'move' = old.id::text;
    return null;
  end if;
  if auth.uid() is null then
    return null; -- mexida feita fora da app
  end if;
  insert into public.activity (actor, kind, data)
  values (auth.uid(), case when new.amount > 0 then 'house_in' else 'house_out' end, jsonb_build_object('move', new.id, 'amount', abs(new.amount)));
  return null;
end;
$$;
revoke execute on function public.log_house_activity() from public, anon, authenticated;

drop trigger if exists activity_house on public.house_savings;
create trigger activity_house after insert or delete on public.house_savings for each row execute function public.log_house_activity();

do $$
declare
  t text;
begin
  foreach t in array array['house_savings', 'house_goal'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261227100000', 'house_savings') on conflict (version) do nothing;
