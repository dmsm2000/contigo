-- Terminar um encontro antes do dia acabar: a hora a que se despediram. Vazio = segue as datas, como sempre.
-- Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run, ANTES de publicar o código.
alter table public.meetings add column if not exists ended_at timestamptz;

insert into supabase_migrations.schema_migrations (version, name) values ('20261228100000', 'meeting_ended') on conflict (version) do nothing;
