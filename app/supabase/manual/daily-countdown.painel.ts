// FICHEIRO GERADO por scripts/bundle-functions.mjs (a partir de functions/daily-countdown/index.ts e functions/_shared). Para colar
// no editor do painel do Supabase. Não editar aqui: muda-se nos originais e gera-se outra vez.
// A contagem diária ("Faltam 3 dias"), as tarefas com prazo hoje e a limpeza dos momentos que passaram das 24 horas. Corre todas as horas (agendada na base de dados, ver
// notificacoes-contagem.sql) e a cada pessoa só manda uma vez por dia, a partir das 9h da casa dela. Publica-se com
// --no-verify-jwt: quem a chama é a base de dados, sem sessão. Chamá-la a mais não faz mal: não repete o aviso do dia.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// A contagem dos dias para o próximo encontro, igual à da app (Início), para o servidor a mandar sozinho. Sem Deno nem
// rede, para se testar com o resto (src/app/core/countdown.spec.ts).

type CountdownLang = 'pt' | 'es' | 'en';

interface Candidate {
  kind: 'meeting' | 'trip';
  /** "2026-12-14" */
  start: string;
  end: string | null;
  /** O sítio da viagem (para o texto). */
  place?: string | null;
}

interface CountdownMessage {
  title: string;
  body: string;
}

const DAY_MS = 86_400_000;

/** Dias de calendário de `today` até `start` (negativo se já passou). */
function daysUntil(start: string, today: string): number {
  return Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

/** O que está a decorrer ou o que começa primeiro (entre encontros e viagens com data confirmada). Sem nada, null. */
function nextCandidate(candidates: readonly Candidate[], today: string): Candidate | null {
  const upcoming = candidates
    .filter((c) => (c.end ?? c.start) >= today)
    .sort((a, b) => a.start.localeCompare(b.start) || (a.kind === 'trip' ? -1 : 1));
  const ongoing = upcoming.find((c) => c.start <= today);
  return ongoing ?? upcoming[0] ?? null;
}

const MONTHS: Record<CountdownLang, string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

function dayMonth(iso: string, lang: CountdownLang): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[lang][m - 1]}`;
}

const TEXT = {
  pt: {
    one: 'Falta 1 dia',
    many: 'Faltam {n} dias',
    today: 'Hoje é o dia! 🎉',
    meeting: 'Para o vosso encontro ({date}).',
    trip: 'Para a viagem{place} ({date}).',
    in: ' a {place}',
    todayMeeting: 'O vosso encontro é hoje.',
    todayTrip: 'A viagem{place} começa hoje.',
  },
  es: {
    one: 'Falta 1 día',
    many: 'Faltan {n} días',
    today: '¡Hoy es el día! 🎉',
    meeting: 'Para vuestro encuentro ({date}).',
    trip: 'Para el viaje{place} ({date}).',
    in: ' a {place}',
    todayMeeting: 'Vuestro encuentro es hoy.',
    todayTrip: 'El viaje{place} empieza hoy.',
  },
  en: {
    one: '1 day to go',
    many: '{n} days to go',
    today: "Today's the day! 🎉",
    meeting: 'Until your meet-up ({date}).',
    trip: 'Until your trip{place} ({date}).',
    in: ' to {place}',
    todayMeeting: 'Your meet-up is today.',
    todayTrip: 'Your trip{place} starts today.',
  },
} as const;

/**
 * O aviso do dia: "Faltam 3 dias" (ícone 3) ou "Hoje é o dia!" (ícone apagado). Sem aviso (null) se já estão juntos ou se
 * não há nada marcado.
 */
function countdownMessage(next: Candidate | null, today: string, lang: CountdownLang): CountdownMessage | null {
  if (!next) return null;
  const days = daysUntil(next.start, today);
  if (days < 0) return null;
  const t = TEXT[lang];
  const place = next.kind === 'trip' && next.place ? t.in.replace('{place}', next.place) : '';
  if (days === 0) {
    return { title: t.today, body: (next.kind === 'trip' ? t.todayTrip : t.todayMeeting).replace('{place}', place) };
  }
  const date = dayMonth(next.start, lang);
  return {
    title: days === 1 ? t.one : t.many.replace('{n}', String(days)),
    body: next.kind === 'trip' ? t.trip.replace('{place}', place).replace('{date}', date) : t.meeting.replace('{date}', date),
  };
}

/** A data e a hora de agora num fuso ("2026-12-02", 9). */
function localTime(now: Date, timeZone: string): { date: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts['year']}-${parts['month']}-${parts['day']}`, hour: Number(parts['hour']) };
}

const TIME_ZONE_OF: Record<string, string> = { porto: 'Europe/Lisbon', madrid: 'Europe/Madrid' };

/** A hora a partir da qual o aviso do dia pode sair, e a hora a partir da qual já não sai (para não acordar ninguém). */
const SEND_FROM_HOUR = 9;
const SEND_UNTIL_HOUR = 21;

/** Já é altura de mandar o aviso de hoje a esta pessoa? (Uma vez por dia, entre as 9h e as 21h dela.) */
function dueNow(now: Date, home: string | null, lastSentOn: string | null): { due: boolean; today: string } {
  const { date, hour } = localTime(now, TIME_ZONE_OF[home ?? ''] ?? 'Europe/Lisbon');
  return { due: hour >= SEND_FROM_HOUR && hour < SEND_UNTIL_HOUR && lastSentOn !== date, today: date };
}

interface DueTask {
  title: string;
  /** Vazio = por decidir. */
  assignees: readonly string[] | null;
  /** "2026-12-14" */
  due_date: string | null;
}

const TASKS_TEXT = {
  pt: { title: 'Prazo hoje ✅', many: '{n} tarefas para hoje: {list}' },
  es: { title: 'Plazo hoy ✅', many: '{n} tareas para hoy: {list}' },
  en: { title: 'Due today ✅', many: '{n} tasks due today: {list}' },
} as const;

/** As tarefas por fazer com prazo hoje de uma pessoa: as dela, as dos dois e as que ainda ninguém agarrou. */
function tasksDueFor(tasks: readonly DueTask[], userId: string, today: string): DueTask[] {
  return tasks.filter((t) => t.due_date === today && (!t.assignees?.length || t.assignees.includes(userId)));
}

/** O aviso da manhã das tarefas, ou null se não há nenhuma para hoje. */
function tasksMessage(due: readonly DueTask[], lang: CountdownLang): CountdownMessage | null {
  if (!due.length) return null;
  const t = TASKS_TEXT[lang];
  const names = due.map((task) => `«${task.title}»`);
  return {
    title: t.title,
    body: due.length === 1 ? names[0] : t.many.replace('{n}', String(due.length)).replace('{list}', () => names.join(', ')),
  };
}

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
