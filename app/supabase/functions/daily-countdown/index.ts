// A contagem diária ("Faltam 3 dias"), as tarefas com prazo hoje e a limpeza dos momentos que passaram das 24 horas. Corre todas as horas (agendada na base de dados, ver
// notificacoes-contagem.sql) e a cada pessoa só manda uma vez por dia, a partir das 9h da casa dela. Publica-se com
// --no-verify-jwt: quem a chama é a base de dados, sem sessão. Chamá-la a mais não faz mal: não repete o aviso do dia.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { type Candidate, type CountdownLang, countdownMessage, dueNow, type DueTask, nextCandidate, tasksDueFor, tasksMessage } from '../_shared/countdown.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Apaga os momentos que passaram das 24 horas, e as fotos deles (a base de dados já não os mostra, mas as fotos ficavam). */
async function cleanMoments(now: Date): Promise<number> {
  const { data: expired } = await admin.from('moments').select('id, path, thumb_path').lt('expires_at', now.toISOString()).limit(500);
  if (!expired?.length) return 0;
  await admin.storage.from('moments').remove(expired.flatMap((m) => [m.path, m.thumb_path]));
  await admin.from('moments').delete().in('id', expired.map((m) => m.id));
  return expired.length;
}

/** Reclama o aviso de hoje desta pessoa: se outra execução já o enviou, devolve false e não se repete. */
async function claimToday(column: 'countdown_pushed_on' | 'tasks_pushed_on', profileId: string, today: string): Promise<boolean> {
  const { data } = await admin
    .from('profiles')
    .update({ [column]: today })
    .eq('id', profileId)
    .or(`${column}.is.null,${column}.lt.${today}`)
    .select('id')
    .maybeSingle();
  return !!data;
}

async function subscriptionsFor(profileId: string, topic: 'countdown' | 'tasks') {
  const { data } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', profileId)
    .contains('topics', [topic]);
  return data ?? [];
}

// O service worker da app mostra o aviso e, ao tocar, abre a página dada. Não mexe no número do ícone.
async function send(
  subscriptions: Awaited<ReturnType<typeof subscriptionsFor>>,
  message: { title: string; body: string },
  tag: string,
  url: string,
): Promise<number> {
  const payload = JSON.stringify({
    notification: {
      title: message.title,
      body: message.body,
      icon: 'icons/icon-192x192.png',
      tag,
      data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } },
    },
  });
  let sent = 0;
  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 43_200 });
      sent++;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('id', sub.id);
      else console.error('push falhou', status, (error as Error).message);
    }
  }
  return sent;
}

/** As tarefas com prazo hoje, uma vez por dia e à mesma hora da contagem. Se a tabela ainda não existe, não faz nada. */
async function pushDueTasks(now: Date): Promise<number> {
  // À parte do resto: sem o tarefas-avisos.sql corrido, a contagem continua a sair.
  const { data: profiles } = await admin.from('profiles').select('id, language, home, tasks_pushed_on');
  const { data: tasks } = await admin.from('tasks').select('title, assignees, due_date').neq('status', 'done').not('due_date', 'is', null);
  if (!tasks?.length) return 0;

  let sent = 0;
  for (const profile of profiles ?? []) {
    const { due, today } = dueNow(now, profile.home, profile.tasks_pushed_on);
    if (!due) continue;
    const message = tasksMessage(tasksDueFor(tasks as DueTask[], profile.id, today), (profile.language as CountdownLang) ?? 'pt');
    if (!message) continue;
    const subscriptions = await subscriptionsFor(profile.id, 'tasks');
    if (!subscriptions.length || !(await claimToday('tasks_pushed_on', profile.id, today))) continue;
    sent += await send(subscriptions, message, 'tasks-due', 'us/tasks');
  }
  return sent;
}

Deno.serve(async () => {
  const now = new Date();
  const cleaned = await cleanMoments(now).catch(() => 0);
  const { data: profiles } = await admin.from('profiles').select('id, language, home, countdown_pushed_on');
  const { data: meetings } = await admin.from('meetings').select('start_date, end_date');
  const { data: trips } = await admin
    .from('trips')
    .select('start_date, end_date, status, dates_confirmed, places(name)')
    .in('status', ['drawn', 'planned', 'prepared', 'ongoing'])
    .eq('dates_confirmed', true);

  const candidates: Candidate[] = [
    ...(meetings ?? []).map((m) => ({ kind: 'meeting' as const, start: m.start_date, end: m.end_date })),
    ...(trips ?? []).map((t) => ({
      kind: 'trip' as const,
      start: t.start_date,
      end: t.end_date,
      place: (t.places as unknown as { name?: string } | null)?.name ?? null,
    })),
  ];

  let sent = 0;
  for (const profile of profiles ?? []) {
    const { due, today } = dueNow(now, profile.home, profile.countdown_pushed_on);
    if (!due) continue;
    const message = countdownMessage(nextCandidate(candidates, today), today, (profile.language as CountdownLang) ?? 'pt');
    if (!message) continue;

    const subscriptions = await subscriptionsFor(profile.id, 'countdown');
    if (!subscriptions.length || !(await claimToday('countdown_pushed_on', profile.id, today))) continue;
    // Tocar na contagem abre o Início.
    sent += await send(subscriptions, message, 'countdown', 'home');
  }
  sent += await pushDueTasks(now).catch(() => 0);
  return json({ sent, cleaned });
});
