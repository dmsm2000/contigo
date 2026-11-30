-- Roteiro editável e pedido de alterações. Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.

-- O ritmo e o que os dois querem da viagem ficam guardados no roteiro, para se pedir alterações ao chat sem os
-- escrever outra vez.
alter table public.trip_itineraries
  add column if not exists pace text check (pace in ('relaxed', 'balanced', 'packed')),
  add column if not exists wants text check (char_length(wants) <= 1500);

insert into supabase_migrations.schema_migrations (version, name) values ('20261201100000', 'itinerary_request') on conflict (version) do nothing;
