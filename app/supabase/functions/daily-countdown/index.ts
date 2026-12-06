// A contagem diária ("Faltam 3 dias") e a limpeza dos momentos que passaram das 24 horas. Corre todas as horas (agendada na base de dados, ver
// notificacoes-contagem.sql) e a cada pessoa só manda uma vez por dia, a partir das 9h da casa dela. Publica-se com
// --no-verify-jwt: quem a chama é a base de dados, sem sessão. Chamá-la a mais não faz mal: não repete o aviso do dia.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { type Candidate, type CountdownLang, countdownMessage, dueNow, nextCandidate } from '../_shared/countdown.ts';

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

Deno.serve(async () => {
  const now = new Date();
  const cleaned = await cleanMoments(now).catch(() => 0);
  const { data: profiles } = await admin.from('profiles').select('id, language, home, countdown_pushed_on');
  const { data: meetings } = await admin.from('meetings').select('start_date, end_date');
  const { data: trips } = await admin
    .from('trips')
    .select('start_date, end_date, status, dates_confirmed, places(name)')
    .in('status', ['drawn', 'prepared', 'ongoing'])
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

    const { data: subscriptions } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', profile.id)
      .contains('topics', ['countdown']);
    if (!subscriptions?.length) continue;

    // Reclama o dia: se outra execução já o enviou, não se repete.
    const { data: claimed } = await admin
      .from('profiles')
      .update({ countdown_pushed_on: today })
      .eq('id', profile.id)
      .or(`countdown_pushed_on.is.null,countdown_pushed_on.lt.${today}`)
      .select('id')
      .maybeSingle();
    if (!claimed) continue;

    // O service worker da app mostra o aviso e, ao tocar, abre o Início. Não mexe no número do ícone.
    const payload = JSON.stringify({
      notification: {
        title: message.title,
        body: message.body,
        icon: 'icons/icon-192x192.png',
        tag: 'countdown',
        data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url: 'home' } } },
      },
    });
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
  }
  return json({ sent, cleaned });
});
