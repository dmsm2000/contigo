-- Vídeos nos momentos (até 30 segundos). Seguro de correr mais de uma vez. Corre antes o momentos.sql.
-- Cola no Supabase > SQL Editor > Run.
--
-- Os vídeos sobem tal como o iPhone os grava (não se comprimem no telemóvel): até 50 MB cada. Convém a câmara do iPhone
-- estar em 1080p (Definições > Câmara > Gravar vídeo). Confirma também em Project Settings > Storage que o limite de
-- tamanho por ficheiro do projeto é de pelo menos 50 MB.

-- O bucket passa a aceitar vídeos (os do iPhone são .mov/.mp4) e ficheiros até 50 MB.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg', 'image/webp', 'video/quicktime', 'video/mp4', 'video/webm']
where id = 'moments';

-- Cada momento é uma foto ou um vídeo; um vídeo diz quanto dura (nunca mais de 30 segundos, com uma pequena folga).
alter table public.moments add column if not exists kind text not null default 'photo';
alter table public.moments add column if not exists duration_ms integer;
alter table public.moments drop constraint if exists moments_kind_check;
alter table public.moments add constraint moments_kind_check check (kind in ('photo', 'video'));
alter table public.moments drop constraint if exists moments_duration_check;
alter table public.moments add constraint moments_duration_check check (
  (kind = 'photo' and duration_ms is null) or (kind = 'video' and duration_ms is not null and duration_ms between 1 and 31000)
);

insert into supabase_migrations.schema_migrations (version, name) values ('20261214100000', 'moment_videos') on conflict (version) do nothing;
