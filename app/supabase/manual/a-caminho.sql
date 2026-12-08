-- "A caminho": quem viaja (para uma viagem ou um encontro) vai dizendo onde está — saiu, já está na cidade, chegou — e
-- se vai atrasado; o outro recebe um aviso em cada passo. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre antes o guia-tudo.sql (is_guide), o novidades.sql (activity), as
-- notificações (notificacoes*.sql, pensar-em-ti.sql, momentos.sql).
--
-- Cada pessoa tem uma linha por viagem (ou encontro) e por sentido (ida ou volta). Só quem viaja mexe na sua linha; os
-- dois veem-nas. Quem escreve as novidades (e daí os avisos) é o gatilho, nunca a app.

create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trip_id uuid references public.trips (id) on delete cascade,
  meeting_id uuid references public.meetings (id) on delete cascade,
  direction text not null default 'out' check (direction in ('out', 'back')),
  departed_at timestamptz,
  landed_at timestamptz,
  arrived_at timestamptz,
  -- Quantos minutos de atraso (somados) e a hora de chegada prevista já com eles (se se sabe a prevista no roteiro).
  delay_min integer not null default 0 check (delay_min between 0 and 1440),
  eta_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint journeys_one_target check ((trip_id is null) <> (meeting_id is null))
);

create unique index if not exists journeys_one_per_leg on public.journeys (user_id, (coalesce(trip_id, meeting_id)), direction);
create index if not exists journeys_trip_idx on public.journeys (trip_id);
create index if not exists journeys_meeting_idx on public.journeys (meeting_id);

-- A quem pertence, a que viagem/encontro e em que sentido não muda; o resto vai-se acrescentando.
create or replace function public.journeys_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.trip_id is distinct from old.trip_id
     or new.meeting_id is distinct from old.meeting_id
     or new.direction is distinct from old.direction then
    raise exception 'Uma deslocação não muda de pessoa, de viagem, de encontro nem de sentido.';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists journeys_guard on public.journeys;
create trigger journeys_guard before update on public.journeys for each row execute function public.journeys_guard();

alter table public.journeys enable row level security;
drop policy if exists "caminho: ler" on public.journeys;
drop policy if exists "caminho: criar" on public.journeys;
drop policy if exists "caminho: atualizar" on public.journeys;
drop policy if exists "caminho: apagar" on public.journeys;
create policy "caminho: ler" on public.journeys for select to authenticated using (true);
create policy "caminho: criar" on public.journeys for insert to authenticated with check (user_id = (select auth.uid()));
create policy "caminho: atualizar" on public.journeys for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "caminho: apagar" on public.journeys for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "guia: sem acesso" on public.journeys;
create policy "guia: sem acesso" on public.journeys as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'journeys') then
    alter publication supabase_realtime add table public.journeys;
  end if;
end;
$$;

-- Novidades (e daí os avisos no telemóvel): saiu, já está na cidade, chegou, vai atrasado. Na volta, o tipo leva "_back".
create or replace function public.log_journey_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_dest text;
begin
  if tg_op = 'INSERT' then
    v_kind := case
      when new.arrived_at is not null then 'journey_arrived'
      when new.landed_at is not null then 'journey_landed'
      when new.departed_at is not null then 'journey_departed'
    end;
  elsif new.arrived_at is not null and old.arrived_at is null then v_kind := 'journey_arrived';
  elsif new.landed_at is not null and old.landed_at is null then v_kind := 'journey_landed';
  elsif new.departed_at is not null and old.departed_at is null then v_kind := 'journey_departed';
  elsif new.delay_min > old.delay_min then v_kind := 'journey_delayed';
  end if;
  if v_kind is null then
    return null;
  end if;
  if new.trip_id is not null then
    select p.name into v_dest from public.trips t join public.places p on p.id = t.place_id where t.id = new.trip_id;
  else
    select case m.at_place when 'porto' then 'Porto' when 'madrid' then 'Madrid' end into v_dest from public.meetings m where m.id = new.meeting_id;
  end if;
  if new.direction = 'back' and v_kind <> 'journey_delayed' then
    v_kind := v_kind || '_back';
  end if;
  insert into public.activity (actor, kind, trip_id, data)
  values (new.user_id, v_kind, new.trip_id,
          jsonb_build_object('direction', new.direction, 'delay', new.delay_min, 'dest', v_dest));
  return null;
end;
$$;

drop trigger if exists activity_journeys on public.journeys;
create trigger activity_journeys after insert or update on public.journeys
  for each row execute function public.log_journey_activity();

-- Um assunto novo nos avisos: "a caminho". Quem já tinha os avisos ligados fica com ele ligado.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'journeys', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'journeys', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['journeys']) as t);

insert into supabase_migrations.schema_migrations (version, name) values ('20261216100000', 'journeys') on conflict (version) do nothing;
