-- Vales com mais de uma vez. Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o vales.sql.

-- Vales com mais de uma vez ("3 massagens"): cada vale diz quantas vezes vale (`uses`) e quantas já se usaram (`used`).
-- Dar como cumprido conta uma vez: enquanto faltarem vezes, o vale volta a "por usar"; na última, fica cumprido. Quantas
-- já se usaram só o gatilho muda (a app não o consegue escrever). Quantas vezes vale só o muda quem o deu, e nunca para
-- menos do que as já usadas.

alter table public.vouchers add column if not exists uses smallint not null default 1;
alter table public.vouchers add column if not exists used smallint not null default 0;
alter table public.vouchers drop constraint if exists vouchers_uses_check;
alter table public.vouchers add constraint vouchers_uses_check check (uses between 1 and 20 and used between 0 and uses);

drop policy if exists "vales: criar" on public.vouchers;
create policy "vales: criar" on public.vouchers for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'open' and used = 0);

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
  if (new.title, new.details, new.emoji, new.for_user, new.valid_until, new.uses)
       is distinct from (old.title, old.details, old.emoji, old.for_user, old.valid_until, old.uses)
     and old.created_by is distinct from v_me then
    raise exception 'Só quem deu o vale o pode mudar.';
  end if;
  -- As vezes usadas só mudam aqui em baixo, ao dar como cumprido.
  new.used := old.used;
  if new.uses < old.used then
    raise exception 'Já se usou mais vezes do que isso.';
  end if;
  if new.status is distinct from old.status then
    -- Pedir (ou desistir de pedir) só o faz quem tem o vale.
    if (new.status = 'requested' or (old.status = 'requested' and new.status = 'open')) and old.for_user is distinct from v_me then
      raise exception 'Só quem tem o vale o pode pedir.';
    end if;
    if new.status = 'done' then
      new.used := old.used + 1;
      -- Ainda faltam vezes: conta esta e o vale volta a estar por usar.
      if new.used < new.uses then
        new.status := 'open';
      end if;
    end if;
    new.requested_at := case when new.status = 'requested' then now() when new.status = 'open' then null else old.requested_at end;
    new.done_at := case when new.status = 'done' then now() else null end;
  elsif new.uses is distinct from old.uses and new.status <> 'done' and old.used >= new.uses then
    -- Baixar as vezes até às já usadas deixa o vale cumprido.
    new.status := 'done';
    new.done_at := now();
  end if;
  new.updated_at := now();
  new.updated_by := v_me;
  return new;
end;
$$;

-- Novidades: cada vez que se usa um vale de várias vezes também conta ("usou uma vez… faltam 2").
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
      v_data := jsonb_build_object('title', left(r->>'title', 80), 'emoji', r->>'emoji', 'for_user', r->>'for_user',
                                   'uses', r->'uses', 'used', r->'used');
      if tg_op = 'INSERT' then v_kind := 'voucher_added';
      elsif r->>'status' = 'done' and o->>'status' is distinct from 'done' then v_kind := 'voucher_done';
      elsif (r->>'used')::integer > coalesce((o->>'used')::integer, 0) then v_kind := 'voucher_used';
      elsif r->>'status' = 'requested' and o->>'status' is distinct from 'requested' then v_kind := 'voucher_requested'; end if;
    else
      v_kind := null;
  end case;

  if v_kind is not null then
    insert into public.activity (actor, kind, trip_id, data) values (v_actor, v_kind, v_trip, v_data);
  end if;
  return null;
end;
$$;


insert into supabase_migrations.schema_migrations (version, name) values ('20261208100000', 'voucher_uses') on conflict (version) do nothing;
