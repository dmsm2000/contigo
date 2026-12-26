-- Respostas aos momentos: uma conversa curta (ou só um emoji) em cada momento, que desaparece com ele ao fim das 24 horas.
-- Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run, ANTES de publicar o código.
-- Corre depois do momentos.sql e do conta-guia.sql.
create table if not exists public.moment_replies (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments (id) on delete cascade,
  author uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists moment_replies_moment_idx on public.moment_replies (moment_id, created_at);

alter table public.moment_replies enable row level security;
revoke all on public.moment_replies from anon, authenticated;
-- Uma resposta não se muda: só se envia ou se apaga. A hora é sempre a do servidor.
grant select, delete on public.moment_replies to authenticated;
grant insert (id, moment_id, author, body) on public.moment_replies to authenticated;

drop policy if exists "respostas: ler" on public.moment_replies;
drop policy if exists "respostas: enviar" on public.moment_replies;
drop policy if exists "respostas: apagar" on public.moment_replies;
drop policy if exists "guia: sem acesso" on public.moment_replies;
create policy "respostas: ler" on public.moment_replies for select to authenticated
  using (exists (select 1 from public.moments m where m.id = moment_id and m.expires_at > now()));
create policy "respostas: enviar" on public.moment_replies for insert to authenticated
  with check (
    author = (select auth.uid())
    and exists (select 1 from public.moments m where m.id = moment_id and m.expires_at > now())
  );
create policy "respostas: apagar" on public.moment_replies for delete to authenticated using (author = (select auth.uid()));
create policy "guia: sem acesso" on public.moment_replies as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

-- Novidades (e daí o aviso no telemóvel). Quando a resposta desaparece, com o momento ou apagada, o texto sai também das novidades.
create or replace function public.log_moment_reply_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.activity where kind = 'moment_replied' and data->>'reply' = old.id::text;
  else
    insert into public.activity (actor, kind, data)
    values (new.author, 'moment_replied', jsonb_build_object('moment_id', new.moment_id, 'reply', new.id, 'body', left(new.body, 120)));
  end if;
  return null;
end;
$$;
revoke execute on function public.log_moment_reply_activity() from public, anon, authenticated;

drop trigger if exists activity_moment_replies on public.moment_replies;
create trigger activity_moment_replies after insert or delete on public.moment_replies
  for each row execute function public.log_moment_reply_activity();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moment_replies') then
    alter publication supabase_realtime add table public.moment_replies;
  end if;
end $$;

insert into supabase_migrations.schema_migrations (version, name) values ('20261229100000', 'moment_replies') on conflict (version) do nothing;
