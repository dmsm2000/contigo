-- Despesas também nos encontros (não só nas viagens). Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run.
--
-- Uma despesa passa a pertencer a uma viagem OU a um encontro (nunca a ambos, nunca a nenhum). As que já existem
-- continuam nas viagens onde estavam. Apagar um encontro apaga as despesas dele, tal como acontece com as viagens.

alter table public.expenses alter column trip_id drop not null;
alter table public.expenses add column if not exists meeting_id uuid references public.meetings (id) on delete cascade;

alter table public.expenses drop constraint if exists expenses_one_target;
alter table public.expenses add constraint expenses_one_target check ((trip_id is null) <> (meeting_id is null));

create index if not exists expenses_meeting_idx on public.expenses (meeting_id, spent_on);

-- A viagem, o encontro e o autor não mudam; o resto (valor, categoria, nota, dia) corrige-se.
create or replace function public.expenses_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.trip_id is distinct from old.trip_id
     or new.meeting_id is distinct from old.meeting_id
     or new.user_id is distinct from old.user_id then
    raise exception 'Uma despesa não muda de viagem, de encontro nem de autor.';
  end if;
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261215100000', 'expenses_meetings') on conflict (version) do nothing;
