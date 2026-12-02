-- Vales (cartões que um dá ao outro). Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o guia-tudo.sql (esta tabela usa a função is_guide) e o novidades.sql (as novidades dos vales).

-- Vales: cartões que um dos dois dá ao outro ("Vale uma massagem de 20 minutos"). Quem recebe pede para o usar quando
-- quiser; quando está cumprido, sai da lista (fica no histórico). Os dois veem todos os vales. O título, os detalhes, o
-- emoji, a validade e para quem é só os muda quem o deu; o estado muda-o qualquer um dos dois, mas só quem o recebeu o
-- pede. Só quem o deu o apaga. A conta do guia (só para o puzzle) não vê nada disto.

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  for_user uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  details text check (details is null or char_length(details) <= 300),
  emoji text not null default '🎟️' check (char_length(emoji) between 1 and 16),
  -- open: por usar; requested: quem o tem quer usá-lo; done: cumprido.
  status text not null default 'open' check (status in ('open', 'requested', 'done')),
  valid_until date,
  requested_at timestamptz,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create index if not exists vouchers_created_idx on public.vouchers (created_at desc);

create or replace function public.vouchers_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'Um vale não muda de quem o deu.';
  end if;
  if (new.title, new.details, new.emoji, new.for_user, new.valid_until)
       is distinct from (old.title, old.details, old.emoji, old.for_user, old.valid_until)
     and old.created_by is distinct from v_me then
    raise exception 'Só quem deu o vale o pode mudar.';
  end if;
  if new.status is distinct from old.status then
    -- Pedir (ou desistir de pedir) só o faz quem tem o vale.
    if (new.status = 'requested' or (old.status = 'requested' and new.status = 'open')) and old.for_user is distinct from v_me then
      raise exception 'Só quem tem o vale o pode pedir.';
    end if;
    new.requested_at := case when new.status = 'requested' then now() when new.status = 'open' then null else old.requested_at end;
    new.done_at := case when new.status = 'done' then now() else null end;
  end if;
  new.updated_at := now();
  new.updated_by := v_me;
  return new;
end;
$$;

drop trigger if exists vouchers_guard on public.vouchers;
create trigger vouchers_guard before update on public.vouchers for each row execute function public.vouchers_guard();

alter table public.vouchers enable row level security;

drop policy if exists "vales: ler" on public.vouchers;
create policy "vales: ler" on public.vouchers for select to authenticated using (true);
drop policy if exists "vales: criar" on public.vouchers;
create policy "vales: criar" on public.vouchers for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'open');
-- O que cada um pode mudar é guardado pelo gatilho acima.
drop policy if exists "vales: mudar" on public.vouchers;
create policy "vales: mudar" on public.vouchers for update to authenticated using (true) with check (true);
drop policy if exists "vales: apagar" on public.vouchers;
create policy "vales: apagar" on public.vouchers for delete to authenticated using (created_by = (select auth.uid()));

drop policy if exists "guia: sem acesso" on public.vouchers;
create policy "guia: sem acesso" on public.vouchers as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'vouchers') then
    alter publication supabase_realtime add table public.vouchers;
  end if;
end $$;

-- Novidades: o outro fica a saber quando recebe um vale, quando lho pedem e quando é cumprido.
create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  v_kind text;
  v_trip uuid;
  v_data jsonb := '{}'::jsonb;
  v_actor uuid := coalesce(auth.uid(), (r->>'created_by')::uuid, (r->>'user_id')::uuid);
begin
  case tg_table_name
    when 'expenses' then
      if tg_op = 'INSERT' then
        v_kind := 'expense'; v_trip := (r->>'trip_id')::uuid;
        v_data := jsonb_build_object('amount', r->'amount_eur', 'category', r->>'category');
      end if;
    when 'onion_deposits' then
      if tg_op = 'INSERT' then
        v_kind := 'deposit'; v_data := jsonb_build_object('amount', r->'amount');
      end if;
    when 'meetings' then
      if tg_op = 'INSERT' then v_kind := 'meeting_added'; else v_kind := 'meeting_cancelled'; end if;
      if tg_op in ('INSERT', 'DELETE') then
        v_data := jsonb_build_object('start', r->>'start_date', 'end', r->>'end_date', 'place', r->>'at_place');
      else
        v_kind := null;
      end if;
    when 'trips' then
      if tg_op = 'INSERT' then
        v_trip := (r->>'id')::uuid;
        v_kind := case r->>'status' when 'planned' then 'trip_planned' when 'past' then 'trip_past' when 'drawn' then 'trip_drawn' else null end;
      elsif r->>'status' is distinct from o->>'status' then
        v_trip := (r->>'id')::uuid; v_kind := 'trip_status'; v_data := jsonb_build_object('status', r->>'status');
      elsif (r->>'dates_confirmed')::boolean and not coalesce((o->>'dates_confirmed')::boolean, false) then
        v_trip := (r->>'id')::uuid; v_kind := 'trip_dates';
        v_data := jsonb_build_object('start', r->>'start_date', 'end', r->>'end_date');
      end if;
    when 'trip_stays' then
      v_trip := (r->>'trip_id')::uuid; v_data := jsonb_build_object('name', r->>'name');
      if tg_op = 'INSERT' then v_kind := 'stay_added';
      elsif (r->>'chosen')::boolean and not coalesce((o->>'chosen')::boolean, false) then v_kind := 'stay_chosen'; end if;
    when 'trip_legs' then
      v_trip := (r->>'trip_id')::uuid;
      v_data := jsonb_build_object('mode', r->>'mode', 'direction', r->>'direction', 'origin', r->>'origin');
      if tg_op = 'INSERT' then v_kind := 'leg_added';
      elsif (r->>'chosen')::boolean and not coalesce((o->>'chosen')::boolean, false) then v_kind := 'leg_chosen'; end if;
    when 'trip_plan_approvals' then
      if tg_op = 'INSERT' then v_kind := 'plan_approved'; v_trip := (r->>'trip_id')::uuid; end if;
    when 'trip_itineraries' then
      v_trip := (r->>'trip_id')::uuid;
      if r->>'status' = 'accepted' and (tg_op = 'INSERT' or o->>'status' is distinct from 'accepted') then v_kind := 'itinerary_accepted';
      elsif tg_op = 'INSERT' and r->>'status' = 'draft' then v_kind := 'itinerary_draft'; end if;
    when 'trip_documents' then
      if tg_op = 'INSERT' then v_kind := 'doc_added'; v_trip := (r->>'trip_id')::uuid; v_data := jsonb_build_object('name', r->>'name'); end if;
    when 'trip_notes' then
      if tg_op = 'INSERT' then v_kind := 'note_added'; v_trip := (r->>'trip_id')::uuid; v_data := jsonb_build_object('body', left(r->>'body', 80)); end if;
    when 'trip_photos' then
      if tg_op = 'INSERT' then v_kind := 'photo_added'; v_trip := (r->>'trip_id')::uuid; end if;
    when 'place_wishes' then
      if tg_op = 'INSERT' then
        v_kind := 'wish_added';
        v_data := jsonb_build_object('name', (select name from public.places where id = (r->>'place_id')::uuid));
      end if;
    when 'ideas' then
      if tg_op = 'INSERT' then v_kind := 'idea_added'; v_data := jsonb_build_object('body', left(r->>'body', 80)); end if;
    when 'vouchers' then
      v_data := jsonb_build_object('title', left(r->>'title', 80), 'emoji', r->>'emoji', 'for_user', r->>'for_user');
      if tg_op = 'INSERT' then v_kind := 'voucher_added';
      elsif r->>'status' = 'requested' and o->>'status' is distinct from 'requested' then v_kind := 'voucher_requested';
      elsif r->>'status' = 'done' and o->>'status' is distinct from 'done' then v_kind := 'voucher_done'; end if;
    else
      v_kind := null;
  end case;

  if v_kind is not null then
    insert into public.activity (actor, kind, trip_id, data) values (v_actor, v_kind, v_trip, v_data);
  end if;
  return null;
end;
$$;

drop trigger if exists activity_vouchers on public.vouchers;
create trigger activity_vouchers after insert or update on public.vouchers for each row execute function public.log_activity();

insert into supabase_migrations.schema_migrations (version, name) values ('20261207100000', 'vouchers') on conflict (version) do nothing;
