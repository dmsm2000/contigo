-- Todas as novidades do sininho passam também a avisos no telemóvel.

-- Dois assuntos novos: viagens (tudo o que é de uma viagem) e ideias e sítios. Quem já tinha os avisos fica com eles ligados.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['trips', 'ideas']) as t);
