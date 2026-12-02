-- Todas as novidades do sininho passam também a avisos no telemóvel (viagens, ideias e sítios, além de vales, encontros
-- e despesas). Seguro de correr mais de uma vez. Cola no Supabase > SQL Editor > Run.
-- Corre antes o notificacoes.sql e o notificacoes-contagem.sql.

-- Dois assuntos novos: viagens (tudo o que é de uma viagem) e ideias e sítios. Quem já tinha os avisos fica com eles ligados.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['trips', 'ideas']) as t);

insert into supabase_migrations.schema_migrations (version, name) values ('20261211100000', 'push_everything') on conflict (version) do nothing;
