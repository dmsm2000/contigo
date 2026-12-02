-- "Estou a pensar em ti": um toque que um manda ao outro. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run. Corre antes o novidades.sql, o guia-tudo.sql e as notificações (notificacoes.sql,
-- notificacoes-contagem.sql e notificacoes-tudo.sql).

-- O toque fica nas novidades (o sininho do outro mostra "Lucía está a pensar em ti") e daí sai o aviso no telemóvel.
-- Quem o escreve é esta função, nunca a app diretamente: só deixa mandar um por minuto e não deixa a conta do guia.
create or replace function public.send_thought()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_now timestamptz := now();
begin
  if v_me is null or public.is_guide(v_me) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.activity
    where actor = v_me and kind = 'thought' and created_at > v_now - interval '1 minute'
  ) then
    raise exception 'too_soon' using errcode = 'P0001';
  end if;
  insert into public.activity (actor, kind, data) values (v_me, 'thought', '{}'::jsonb);
  return v_now;
end;
$$;

revoke execute on function public.send_thought() from public, anon;
grant execute on function public.send_thought() to authenticated;

-- Um assunto novo nos avisos: os toques. Quem já tinha os avisos ligados fica com ele ligado.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['thoughts']) as t);

insert into supabase_migrations.schema_migrations (version, name) values ('20261212100000', 'thoughts') on conflict (version) do nothing;
