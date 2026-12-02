-- Notificações push (avisos no telemóvel, mesmo com a app fechada). Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre antes o guia-tudo.sql (usa is_guide) e o novidades.sql (usa a tabela activity).

-- Os telemóveis registados para receber avisos. Cada um só vê e muda os seus.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  -- Que tipo de avisos este telemóvel recebe: vales, encontros e despesas.
  topics text[] not null default array['vouchers', 'meetings', 'expenses'] check (topics <@ array['vouchers', 'meetings', 'expenses']),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "avisos: ler" on public.push_subscriptions;
drop policy if exists "avisos: criar" on public.push_subscriptions;
drop policy if exists "avisos: mudar" on public.push_subscriptions;
drop policy if exists "avisos: apagar" on public.push_subscriptions;
create policy "avisos: ler" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "avisos: criar" on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "avisos: mudar" on public.push_subscriptions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "avisos: apagar" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "guia: sem acesso" on public.push_subscriptions;
create policy "guia: sem acesso" on public.push_subscriptions as restrictive for all to authenticated
  using (not public.is_guide((select auth.uid())))
  with check (not public.is_guide((select auth.uid())));

-- Cada novidade só dá um aviso: a função marca-a como enviada antes de a enviar.
alter table public.activity add column if not exists push_sent_at timestamptz;
update public.activity set push_sent_at = now() where push_sent_at is null and created_at < now() - interval '1 minute';

-- Onde está a função que envia os avisos. Ninguém (a não ser a base de dados) lê isto: sem políticas.
create table if not exists public.push_config (key text primary key, value text not null);
alter table public.push_config enable row level security;

-- Quando há uma novidade nova, chama a função (sem esperar pela resposta e sem nunca atrapalhar quem a criou).
create extension if not exists pg_net with schema extensions;

create or replace function public.push_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  select value into v_url from public.push_config where key = 'functions_url';
  if v_url is null then return null; end if;
  perform net.http_post(
    url := v_url || '/send-push',
    body := jsonb_build_object('activity_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json')
  );
  return null;
exception when others then
  return null; -- um aviso que falha nunca pode impedir a novidade de ser guardada
end;
$$;

drop trigger if exists activity_push on public.activity;
create trigger activity_push after insert on public.activity for each row execute function public.push_notify();

-- O endereço das funções do projeto (o mesmo endereço público que a app já usa).
insert into public.push_config (key, value) values ('functions_url', 'https://zaouwqojgfxllmmvmkph.supabase.co/functions/v1')
on conflict (key) do update set value = excluded.value;

insert into supabase_migrations.schema_migrations (version, name) values ('20261209100000', 'push') on conflict (version) do nothing;
