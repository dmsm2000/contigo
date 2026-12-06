-- Momentos: fotos que um partilha com o outro e que desaparecem ao fim de 24 horas. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre antes o guia-tudo.sql (is_guide), o novidades.sql (activity) e as
-- notificações (notificacoes.sql, notificacoes-contagem.sql, notificacoes-tudo.sql e pensar-em-ti.sql).
--
-- Depois de partilhado, um momento não se muda: só se apaga (quem o partilhou). Os dois veem os momentos que ainda não
-- passaram das 24 horas; a limpeza de hora a hora (a função daily-countdown) apaga os que passaram, e as fotos com eles.

-- As fotos, num bucket privado: só versões otimizadas e uma miniatura. Cada um guarda na sua pasta ("<id>/...").
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('moments', 'moments', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "momentos: ler" on storage.objects;
drop policy if exists "momentos: enviar" on storage.objects;
drop policy if exists "momentos: apagar" on storage.objects;
create policy "momentos: ler" on storage.objects for select to authenticated using (bucket_id = 'moments');
create policy "momentos: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'moments' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "momentos: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null check (char_length(path) <= 300),
  thumb_path text not null check (char_length(thumb_path) <= 300),
  width integer check (width > 0),
  height integer check (height > 0),
  caption text check (char_length(caption) <= 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists moments_expires_idx on public.moments (expires_at);

alter table public.moments enable row level security;
drop policy if exists "momentos: ver" on public.moments;
drop policy if exists "momentos: partilhar" on public.moments;
drop policy if exists "momentos: apagar" on public.moments;
-- Só se veem os que ainda não passaram das 24 horas.
create policy "momentos: ver" on public.moments for select to authenticated using (expires_at > now());
-- Cada um partilha os seus, com as fotos na sua pasta, e nunca com mais de 24 horas de vida.
create policy "momentos: partilhar" on public.moments for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and path like (select auth.uid())::text || '/%'
    and thumb_path like (select auth.uid())::text || '/%'
    and expires_at <= now() + interval '24 hours 1 minute'
  );
create policy "momentos: apagar" on public.moments for delete to authenticated using (created_by = (select auth.uid()));
-- Sem política de mudar: depois de partilhado, não se edita.
drop policy if exists "guia: sem acesso" on public.moments;
create policy "guia: sem acesso" on public.moments as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

-- Quem viu cada momento (e quando), e se lhe deu um coração.
create table if not exists public.moment_views (
  moment_id uuid not null references public.moments (id) on delete cascade,
  viewer uuid not null default auth.uid() references auth.users (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  loved_at timestamptz,
  primary key (moment_id, viewer)
);

alter table public.moment_views enable row level security;
drop policy if exists "vistos: ver" on public.moment_views;
drop policy if exists "vistos: marcar" on public.moment_views;
drop policy if exists "vistos: coração" on public.moment_views;
-- Vejo o que eu vi, e quem viu os meus.
create policy "vistos: ver" on public.moment_views for select to authenticated
  using (
    viewer = (select auth.uid())
    or exists (select 1 from public.moments m where m.id = moment_id and m.created_by = (select auth.uid()))
  );
-- Só se marca como visto um momento do outro, ainda ativo, e em meu nome.
create policy "vistos: marcar" on public.moment_views for insert to authenticated
  with check (
    viewer = (select auth.uid())
    and exists (select 1 from public.moments m where m.id = moment_id and m.created_by <> (select auth.uid()) and m.expires_at > now())
  );
create policy "vistos: coração" on public.moment_views for update to authenticated
  using (viewer = (select auth.uid()))
  with check (
    viewer = (select auth.uid())
    and exists (select 1 from public.moments m where m.id = moment_id and m.created_by <> (select auth.uid()))
  );
drop policy if exists "guia: sem acesso" on public.moment_views;
create policy "guia: sem acesso" on public.moment_views as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

-- Novidades (e daí os avisos no telemóvel): um momento novo, e um coração num momento.
create or replace function public.log_moment_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'moments' and tg_op = 'INSERT' then
    insert into public.activity (actor, kind, data)
    values (new.created_by, 'moment_added', jsonb_build_object('caption', left(new.caption, 80)));
  elsif tg_table_name = 'moment_views' and new.loved_at is not null
    and (tg_op = 'INSERT' or old.loved_at is null) then
    insert into public.activity (actor, kind, data)
    values (new.viewer, 'moment_loved', jsonb_build_object('moment_id', new.moment_id));
  end if;
  return null;
end;
$$;

drop trigger if exists activity_moments on public.moments;
create trigger activity_moments after insert on public.moments for each row execute function public.log_moment_activity();
drop trigger if exists activity_moment_views on public.moment_views;
create trigger activity_moment_views after insert or update on public.moment_views
  for each row execute function public.log_moment_activity();

-- Tempo real: o cartão do Início atualiza-se quando o outro partilha, vê ou dá um coração.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moments') then
    alter publication supabase_realtime add table public.moments;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moment_views') then
    alter publication supabase_realtime add table public.moment_views;
  end if;
end;
$$;

-- Um assunto novo nos avisos: os momentos. Quem já tinha os avisos ligados fica com ele ligado.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['moments']) as t);

insert into supabase_migrations.schema_migrations (version, name) values ('20261213100000', 'moments') on conflict (version) do nothing;
