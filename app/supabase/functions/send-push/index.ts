// Envia o aviso de uma novidade ao telemóvel do outro. É chamada pela base de dados (gatilho activity_push) com o id da
// novidade. Publica-se com --no-verify-jwt: quem a chama não tem sessão. Não há nada a abusar: a função só envia
// novidades que existem, uma vez cada (marca push_sent_at antes de enviar), e só ao outro membro do casal.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { type Lang, messageFor } from '../_shared/push-message.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  const { activity_id } = await request.json().catch(() => ({}));
  if (typeof activity_id !== 'string') return json({ error: 'sem activity_id' }, 400);

  // Reclama a novidade: se já foi enviada (ou não existe), não faz nada.
  const { data: claimed } = await admin
    .from('activity')
    .update({ push_sent_at: new Date().toISOString() })
    .eq('id', activity_id)
    .is('push_sent_at', null)
    .select('actor, kind, data')
    .maybeSingle();
  if (!claimed) return json({ skipped: 'já enviada ou inexistente' });

  const { data: profiles } = await admin.from('profiles').select('id, name, language');
  const actor = profiles?.find((p) => p.id === claimed.actor);
  const recipients = (profiles ?? []).filter((p) => p.id !== claimed.actor);
  let sent = 0;

  for (const recipient of recipients) {
    const message = messageFor(claimed, actor?.name ?? '', (recipient.language as Lang) ?? 'pt');
    if (!message) continue;
    const { data: subscriptions } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, topics')
      .eq('user_id', recipient.id)
      .contains('topics', [message.topic]);

    // Formato que o service worker da app (Angular) mostra e abre sozinho.
    const payload = JSON.stringify({
      notification: {
        title: message.title,
        body: message.body,
        icon: 'icons/icon-192x192.png',
        tag: claimed.kind,
        data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url: message.url } } },
      },
    });

    for (const sub of subscriptions ?? []) {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 86_400 });
        sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // O telemóvel já não está registado (app apagada ou avisos desligados): deixa-se de lhe escrever.
        if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('id', sub.id);
        else console.error('push falhou', status, (error as Error).message);
      }
    }
  }
  return json({ sent });
});
