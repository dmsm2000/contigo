-- Avisos das tarefas: novidades (e daí o aviso no telemóvel) quando o outro te dá uma tarefa ou conclui uma em que entras,
-- e o assunto "Tarefas" nos avisos, com o "prazo hoje" de manhã. Seguro de correr mais de uma vez.
-- Cola no Supabase > SQL Editor > Run, ANTES de fazer push do código e de publicar as funções. Corre depois do tarefas.sql,
-- do novidades.sql e dos notificacoes*.sql.

create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_before uuid[] := '{}';
  v_data jsonb;
begin
  if tg_op = 'DELETE' then
    delete from public.activity
    where kind in ('task_assigned', 'task_shared', 'task_done') and data->>'task' = old.id::text;
    return null;
  end if;
  if v_actor is null then
    return null; -- mexida feita fora da app
  end if;
  v_data := jsonb_build_object('task', new.id, 'title', left(new.title, 80));

  if tg_op = 'UPDATE' then
    v_before := old.assignees;
    -- A quem a tarefa foi tirada já não precisa de saber que lha deram.
    delete from public.activity
    where kind in ('task_assigned', 'task_shared') and data->>'task' = new.id::text
      and exists (select 1 from unnest(v_before) as a where not (a = any (new.assignees)) and a <> actor);
    -- Voltou a ficar por fazer: o "concluiu" deixou de ser verdade.
    if old.status = 'done' and new.status <> 'done' then
      delete from public.activity where kind = 'task_done' and data->>'task' = new.id::text;
    end if;
    -- Concluída agora, e o outro entra nela.
    if new.status = 'done' and old.status <> 'done'
       and exists (select 1 from unnest(new.assignees) as a where a <> v_actor) then
      insert into public.activity (actor, kind, data) values (v_actor, 'task_done', v_data);
      return null;
    end if;
  end if;

  -- Dada agora ao outro (sozinho ou aos dois). Uma tarefa já feita não se "dá".
  if new.status <> 'done'
     and exists (select 1 from unnest(new.assignees) as a where a <> v_actor and not (a = any (v_before))) then
    insert into public.activity (actor, kind, data)
    values (v_actor, case when cardinality(new.assignees) > 1 then 'task_shared' else 'task_assigned' end, v_data);
  end if;
  return null;
end;
$$;

drop trigger if exists activity_tasks on public.tasks;
create trigger activity_tasks after insert or update or delete on public.tasks
  for each row execute function public.log_task_activity();

-- Um assunto novo nos avisos: "tarefas". Quem já tinha os avisos ligados fica com ele ligado.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_topics_check;
alter table public.push_subscriptions add constraint push_subscriptions_topics_check
  check (topics <@ array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'journeys', 'tasks', 'countdown']);
alter table public.push_subscriptions alter column topics
  set default array['vouchers', 'meetings', 'expenses', 'trips', 'ideas', 'thoughts', 'moments', 'journeys', 'tasks', 'countdown'];
update public.push_subscriptions
  set topics = (select array_agg(distinct t) from unnest(topics || array['tasks']) as t);

-- O último dia em que cada um recebeu o aviso das tarefas com prazo nesse dia (só um por dia).
alter table public.profiles add column if not exists tasks_pushed_on date;

insert into supabase_migrations.schema_migrations (version, name) values ('20261219100000', 'tasks_notices') on conflict (version) do nothing;
