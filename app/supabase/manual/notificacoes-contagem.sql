-- Contagem diária e número no ícone (fase 2 das notificações). Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre antes o notificacoes.sql (usa push_subscriptions e push_config).
--
-- Antes: Database > Extensions > ativa "pg_cron" (se ainda não estiver). Este SQL tenta ativá-la sozinho.

-- Um assunto novo: a contagem ("Faltam 3 dias"). Quem já tinha os avisos ligados fica com ele ligado.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'countdown']);
alter table public.push_subscriptions alter column topics set default array['vouchers', 'meetings', 'expenses', 'countdown'];
update public.push_subscriptions set topics = array_append(topics, 'countdown') where not ('countdown' = any (topics));

-- O último dia em que cada um recebeu o aviso da contagem (só se manda um por dia).
alter table public.profiles add column if not exists countdown_pushed_on date;

-- Todas as horas (aos 5 minutos), a função vê se já é altura de avisar alguém: a partir das 9h da casa de cada um.
create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  perform cron.unschedule('push-countdown');
exception when others then
  null; -- ainda não existia
end;
$$;

select cron.schedule(
  'push-countdown',
  '5 * * * *',
  $job$
    select net.http_post(
      url := (select value from public.push_config where key = 'functions_url') || '/daily-countdown',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  $job$
);

insert into supabase_migrations.schema_migrations (version, name) values ('20261210100000', 'push_countdown') on conflict (version) do nothing;
