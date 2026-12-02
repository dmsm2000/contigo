// FICHEIRO GERADO a partir de functions/send-push/index.ts + functions/_shared/push-message.ts, para colar no editor do
// painel do Supabase (que só aceita um ficheiro). Não editar aqui: muda-se nos originais e gera-se outra vez.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// O texto e o destino de cada aviso. Sem Deno nem rede, para se testar com o resto (src/app/core/push-message.spec.ts).

type Lang = 'pt' | 'es' | 'en';
type Topic = 'vouchers' | 'meetings' | 'expenses';

interface PushActivity {
  kind: string;
  data: Record<string, unknown>;
}

interface PushMessage {
  topic: Topic;
  title: string;
  body: string;
  /** Para onde leva tocar no aviso (relativo à raiz da app). */
  url: string;
}

const TOPIC_OF: Record<string, Topic> = {
  voucher_added: 'vouchers',
  voucher_requested: 'vouchers',
  voucher_used: 'vouchers',
  voucher_done: 'vouchers',
  meeting_added: 'meetings',
  meeting_cancelled: 'meetings',
  expense: 'expenses',
};

const URL_OF: Record<Topic, string> = { vouchers: 'us/vouchers', meetings: 'availability', expenses: 'us/expenses' };

const BODY: Record<Lang, Record<string, string>> = {
  pt: {
    voucher_added: '{name} deu-te um vale: {emoji} {title}',
    voucher_requested: '{name} quer usar o vale: {emoji} {title}',
    voucher_used: '{name} deu o vale como usado: {emoji} {title}',
    voucher_done: '{name} deu o vale como cumprido: {emoji} {title}',
    meeting_added: '{name} marcou um encontro: {when}',
    meeting_cancelled: '{name} cancelou o encontro de {when}',
    expense: '{name} registou uma despesa de {amount}',
  },
  es: {
    voucher_added: '{name} te ha dado un vale: {emoji} {title}',
    voucher_requested: '{name} quiere usar el vale: {emoji} {title}',
    voucher_used: '{name} ha marcado el vale como usado: {emoji} {title}',
    voucher_done: '{name} ha marcado el vale como cumplido: {emoji} {title}',
    meeting_added: '{name} ha marcado un encuentro: {when}',
    meeting_cancelled: '{name} ha cancelado el encuentro de {when}',
    expense: '{name} ha registrado un gasto de {amount}',
  },
  en: {
    voucher_added: '{name} gave you a voucher: {emoji} {title}',
    voucher_requested: '{name} wants to use the voucher: {emoji} {title}',
    voucher_used: '{name} marked the voucher as used: {emoji} {title}',
    voucher_done: '{name} marked the voucher as done: {emoji} {title}',
    meeting_added: '{name} planned a meet-up: {when}',
    meeting_cancelled: '{name} cancelled the meet-up on {when}',
    expense: '{name} logged an expense of {amount}',
  },
};

const TITLE: Record<Topic, Record<Lang, string>> = {
  vouchers: { pt: 'Vales', es: 'Vales', en: 'Vouchers' },
  meetings: { pt: 'Encontros', es: 'Encuentros', en: 'Meet-ups' },
  expenses: { pt: 'Despesas', es: 'Gastos', en: 'Expenses' },
};

const MONTHS: Record<Lang, string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** "2026-12-14" → "14 dez"; com fim: "14–16 dez". Sem Intl, para dar o mesmo em qualquer servidor. */
function shortDate(start: unknown, end: unknown, lang: Lang): string {
  const s = parse(start);
  if (!s) return '';
  const e = parse(end);
  const month = (d: { m: number }) => MONTHS[lang][d.m - 1];
  if (!e || (e.y === s.y && e.m === s.m && e.d === s.d)) return `${s.d} ${month(s)}`;
  if (e.y === s.y && e.m === s.m) return `${s.d}–${e.d} ${month(s)}`;
  return `${s.d} ${month(s)} – ${e.d} ${month(e)}`;
}

function parse(value: unknown): { y: number; m: number; d: number } | null {
  const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) } : null;
}

function money(amount: unknown, lang: Lang): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const text = n.toFixed(2).replace(/\.00$/, '');
  return lang === 'en' ? `€${text}` : `${text.replace('.', ',')} €`;
}

/** O aviso para uma novidade, ou null se esse tipo de novidade não dá aviso. */
function messageFor(activity: PushActivity, actorName: string, lang: Lang): PushMessage | null {
  const topic = TOPIC_OF[activity.kind];
  if (!topic) return null;
  const d = activity.data ?? {};
  const values: Record<string, string> = {
    name: actorName || (lang === 'en' ? 'Your partner' : lang === 'es' ? 'Tu amor' : 'O teu amor'),
    title: String(d['title'] ?? ''),
    emoji: String(d['emoji'] ?? '🎟️'),
    when: shortDate(d['start'], d['end'], lang),
    amount: money(d['amount'], lang),
  };
  const body = BODY[lang][activity.kind].replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '').replace(/\s+/g, ' ').trim();
  return { topic, title: TITLE[topic][lang], body, url: URL_OF[topic] };
}

// Envia o aviso de uma novidade ao telemóvel do outro. É chamada pela base de dados (gatilho activity_push) com o id da
// novidade. Publica-se com --no-verify-jwt: quem a chama não tem sessão. Não há nada a abusar: a função só envia
// novidades que existem, uma vez cada (marca push_sent_at antes de enviar), e só ao outro membro do casal.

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
