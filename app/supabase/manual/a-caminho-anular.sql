-- "A caminho": anular um passo (carreguei em "Cheguei" sem querer) ou um atraso tira também a novidade que ele criou, para
-- o outro não ficar com um "chegou" que não aconteceu. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre depois do a-caminho.sql.
-- O aviso que já tenha chegado ao telemóvel não se consegue chamar de volta; sai quando o outro abrir o sininho.

create or replace function public.undo_journey_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_suffix text := case when new.direction = 'back' then '_back' else '' end;
  v_kinds text[] := array[]::text[];
begin
  if old.departed_at is not null and new.departed_at is null then v_kinds := v_kinds || ('journey_departed' || v_suffix); end if;
  if old.landed_at is not null and new.landed_at is null then v_kinds := v_kinds || ('journey_landed' || v_suffix); end if;
  if old.arrived_at is not null and new.arrived_at is null then v_kinds := v_kinds || ('journey_arrived' || v_suffix); end if;
  if old.delay_min > 0 and new.delay_min = 0 then v_kinds := v_kinds || 'journey_delayed'::text; end if;
  if cardinality(v_kinds) = 0 then
    return null;
  end if;
  -- Só as novidades desta deslocação: minhas, desta viagem (ou de um encontro), deste sentido e desde que a linha existe.
  delete from public.activity a
  where a.actor = new.user_id
    and a.kind = any (v_kinds)
    and a.trip_id is not distinct from new.trip_id
    and a.data ->> 'direction' = new.direction
    and a.created_at >= new.created_at;
  return null;
end;
$$;

drop trigger if exists activity_journeys_undo on public.journeys;
create trigger activity_journeys_undo after update on public.journeys
  for each row execute function public.undo_journey_activity();

insert into supabase_migrations.schema_migrations (version, name) values ('20261217100000', 'journeys_undo') on conflict (version) do nothing;
