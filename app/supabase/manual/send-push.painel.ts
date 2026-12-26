// FICHEIRO GERADO por scripts/bundle-functions.mjs (a partir de functions/send-push/index.ts e functions/_shared). Para colar
// no editor do painel do Supabase. Não editar aqui: muda-se nos originais e gera-se outra vez.
// Envia o aviso de uma novidade ao telemóvel do outro. É chamada pela base de dados (gatilho activity_push) com o id da
// novidade. Publica-se com --no-verify-jwt: quem a chama não tem sessão. Não há nada a abusar: a função só envia
// novidades que existem, uma vez cada (marca push_sent_at antes de enviar), e só ao outro membro do casal.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// GERADO por scripts/make-push-texts.mjs a partir de public/i18n. Não editar à mão.
const PUSH_TEXTS = {
  "pt": {
    "kinds": {
      "expense": "{who} registou {amount} em {category} ({trip})",
      "deposit": "{who} pôs {amount} no coco",
      "house_in": "{who} regou o Coqueiro com {amount}",
      "house_out": "{who} tirou {amount} do Coqueiro",
      "meeting_added": "{who} marcou um encontro: {place}, {when}",
      "meeting_cancelled": "{who} cancelou o encontro de {when}",
      "trip_planned": "{who} começou a planear {trip}",
      "trip_past": "{who} registou a viagem a {trip}",
      "trip_drawn": "{who} sorteou {trip}",
      "trip_status": "{who} passou {trip} a «{status}»",
      "trip_dates": "{who} confirmou as datas de {trip}: {when}",
      "stay_added": "{who} juntou um alojamento a {trip}: {name}",
      "stay_chosen": "{who} escolheu o alojamento «{name}» para {trip}",
      "leg_added": "{who} juntou {direction} de {mode} a {trip}",
      "leg_chosen": "{who} escolheu {direction} de {mode} para {trip}",
      "plan_approved": "{who} aprovou o plano de {trip}",
      "itinerary_accepted": "{who} atualizou o roteiro de {trip}",
      "itinerary_draft": "{who} propôs uma nova versão do roteiro de {trip}",
      "doc_added": "{who} juntou um documento a {trip}: {name}",
      "note_added": "{who} deixou um post-it em {trip}: «{body}»",
      "photo_added": "{who} juntou uma foto a {trip}",
      "wish_added": "{who} juntou {name} aos sítios por ir",
      "idea_added": "{who} deixou uma ideia: «{body}»",
      "voucher_added": "{who} deu-te um vale: {emoji} «{title}»",
      "voucher_requested": "{who} quer usar o vale {emoji} «{title}»",
      "voucher_done": "{who} deu como cumprido o vale {emoji} «{title}»",
      "voucher_used": "{who} usou uma vez o vale {emoji} «{title}» (faltam {left})",
      "thought": "{who} está a pensar em ti 💗",
      "moment_added": "{who} partilhou um momento 📸",
      "moment_loved": "{who} adorou o teu momento 💗",
      "moment_replied": "{who} respondeu a um momento: «{body}»",
      "journey_departed": "{who} vai a caminho 🧳💗",
      "journey_landed": "{who} já chegou à cidade 📍",
      "journey_arrived": "{who} chegou! 💗",
      "journey_departed_back": "{who} vai a caminho de casa 🧳",
      "journey_landed_back": "{who} já chegou à cidade 📍",
      "journey_arrived_back": "{who} já chegou a casa 🏠",
      "journey_delayed": "{who} vai atrasado {delay} ⏱️",
      "task_assigned": "{who} deu-te uma tarefa: «{title}»",
      "task_shared": "{who} pôs uma tarefa para os dois: «{title}»",
      "task_done": "{who} concluiu a tarefa «{title}»"
    },
    "category": {
      "transport": "Transporte",
      "stay": "Alojamento",
      "food": "Comida",
      "activities": "Atividades",
      "other": "Outros"
    },
    "mode": {
      "car": "Carro",
      "train": "Comboio",
      "bus": "Autocarro",
      "flight": "Avião",
      "other": "Outro"
    },
    "status": {
      "planned": "a planear",
      "drawn": "sorteada",
      "prepared": "preparada",
      "ongoing": "a decorrer",
      "past": "feita",
      "closed": "fechada"
    },
    "direction": {
      "out": "a ida",
      "back": "a volta"
    },
    "at": {
      "porto": "No Porto",
      "madrid": "Em Madrid",
      "other": "Noutro sítio"
    },
    "aTrip": "a viagem",
    "theOther": "A outra pessoa"
  },
  "es": {
    "kinds": {
      "expense": "{who} registró {amount} en {category} ({trip})",
      "deposit": "{who} puso {amount} en el coco",
      "house_in": "{who} regó el Cocotero con {amount}",
      "house_out": "{who} sacó {amount} del Cocotero",
      "meeting_added": "{who} marcó un encuentro: {place}, {when}",
      "meeting_cancelled": "{who} canceló el encuentro de {when}",
      "trip_planned": "{who} empezó a planear {trip}",
      "trip_past": "{who} registró el viaje a {trip}",
      "trip_drawn": "{who} sorteó {trip}",
      "trip_status": "{who} pasó {trip} a «{status}»",
      "trip_dates": "{who} confirmó las fechas de {trip}: {when}",
      "stay_added": "{who} añadió un alojamiento a {trip}: {name}",
      "stay_chosen": "{who} eligió el alojamiento «{name}» para {trip}",
      "leg_added": "{who} añadió {direction} de {mode} a {trip}",
      "leg_chosen": "{who} eligió {direction} de {mode} para {trip}",
      "plan_approved": "{who} aprobó el plan de {trip}",
      "itinerary_accepted": "{who} actualizó el itinerario de {trip}",
      "itinerary_draft": "{who} propuso una nueva versión del itinerario de {trip}",
      "doc_added": "{who} añadió un documento a {trip}: {name}",
      "note_added": "{who} dejó un post-it en {trip}: «{body}»",
      "photo_added": "{who} añadió una foto a {trip}",
      "wish_added": "{who} añadió {name} a los sitios pendientes",
      "idea_added": "{who} dejó una idea: «{body}»",
      "voucher_added": "{who} te ha dado un vale: {emoji} «{title}»",
      "voucher_requested": "{who} quiere usar el vale {emoji} «{title}»",
      "voucher_done": "{who} ha dado por cumplido el vale {emoji} «{title}»",
      "voucher_used": "{who} ha usado una vez el vale {emoji} «{title}» (quedan {left})",
      "thought": "{who} está pensando en ti 💗",
      "moment_added": "{who} ha compartido un momento 📸",
      "moment_loved": "A {who} le encanta tu momento 💗",
      "moment_replied": "{who} respondió a un momento: «{body}»",
      "journey_departed": "{who} va de camino 🧳💗",
      "journey_landed": "{who} ya está en la ciudad 📍",
      "journey_arrived": "¡{who} ha llegado! 💗",
      "journey_departed_back": "{who} va de camino a casa 🧳",
      "journey_landed_back": "{who} ya está en la ciudad 📍",
      "journey_arrived_back": "{who} ya ha llegado a casa 🏠",
      "journey_delayed": "{who} va con retraso de {delay} ⏱️",
      "task_assigned": "{who} te ha dado una tarea: «{title}»",
      "task_shared": "{who} ha puesto una tarea para los dos: «{title}»",
      "task_done": "{who} ha terminado la tarea «{title}»"
    },
    "category": {
      "transport": "Transporte",
      "stay": "Alojamiento",
      "food": "Comida",
      "activities": "Actividades",
      "other": "Otros"
    },
    "mode": {
      "car": "Coche",
      "train": "Tren",
      "bus": "Autobús",
      "flight": "Avión",
      "other": "Otro"
    },
    "status": {
      "planned": "en planificación",
      "drawn": "sorteado",
      "prepared": "preparado",
      "ongoing": "en curso",
      "past": "hecho",
      "closed": "cerrado"
    },
    "direction": {
      "out": "la ida",
      "back": "la vuelta"
    },
    "at": {
      "porto": "En Oporto",
      "madrid": "En Madrid",
      "other": "En otro sitio"
    },
    "aTrip": "el viaje",
    "theOther": "La otra persona"
  },
  "en": {
    "kinds": {
      "expense": "{who} logged {amount} on {category} ({trip})",
      "deposit": "{who} put {amount} in the coconut",
      "house_in": "{who} watered the Palm tree with {amount}",
      "house_out": "{who} took {amount} from the Palm tree",
      "meeting_added": "{who} set up a meet-up: {place}, {when}",
      "meeting_cancelled": "{who} cancelled the meet-up on {when}",
      "trip_planned": "{who} started planning {trip}",
      "trip_past": "{who} logged the trip to {trip}",
      "trip_drawn": "{who} drew {trip}",
      "trip_status": "{who} moved {trip} to “{status}”",
      "trip_dates": "{who} confirmed the dates for {trip}: {when}",
      "stay_added": "{who} added a stay to {trip}: {name}",
      "stay_chosen": "{who} chose the stay “{name}” for {trip}",
      "leg_added": "{who} added {direction} by {mode} to {trip}",
      "leg_chosen": "{who} chose {direction} by {mode} for {trip}",
      "plan_approved": "{who} approved the plan for {trip}",
      "itinerary_accepted": "{who} updated the itinerary for {trip}",
      "itinerary_draft": "{who} proposed a new version of the itinerary for {trip}",
      "doc_added": "{who} added a document to {trip}: {name}",
      "note_added": "{who} left a post-it on {trip}: “{body}”",
      "photo_added": "{who} added a photo to {trip}",
      "wish_added": "{who} added {name} to the want-to-go list",
      "idea_added": "{who} left an idea: “{body}”",
      "voucher_added": "{who} gave you a voucher: {emoji} “{title}”",
      "voucher_requested": "{who} wants to use the voucher {emoji} “{title}”",
      "voucher_done": "{who} marked the voucher {emoji} “{title}” as done",
      "voucher_used": "{who} used the voucher {emoji} “{title}” once ({left} left)",
      "thought": "{who} is thinking of you 💗",
      "moment_added": "{who} shared a moment 📸",
      "moment_loved": "{who} loved your moment 💗",
      "moment_replied": "{who} replied to a moment: “{body}”",
      "journey_departed": "{who} is on the way 🧳💗",
      "journey_landed": "{who} is in the city 📍",
      "journey_arrived": "{who} has arrived! 💗",
      "journey_departed_back": "{who} is on the way home 🧳",
      "journey_landed_back": "{who} is in the city 📍",
      "journey_arrived_back": "{who} is home 🏠",
      "journey_delayed": "{who} is running {delay} late ⏱️",
      "task_assigned": "{who} gave you a task: «{title}»",
      "task_shared": "{who} added a task for you both: «{title}»",
      "task_done": "{who} finished the task «{title}»"
    },
    "category": {
      "transport": "Transport",
      "stay": "Stay",
      "food": "Food",
      "activities": "Activities",
      "other": "Other"
    },
    "mode": {
      "car": "Car",
      "train": "Train",
      "bus": "Bus",
      "flight": "Flight",
      "other": "Other"
    },
    "status": {
      "planned": "planning",
      "drawn": "drawn",
      "prepared": "ready",
      "ongoing": "under way",
      "past": "done",
      "closed": "closed"
    },
    "direction": {
      "out": "the outbound",
      "back": "the return"
    },
    "at": {
      "porto": "In Porto",
      "madrid": "In Madrid",
      "other": "Somewhere else"
    },
    "aTrip": "the trip",
    "theOther": "The other person"
  }
} as const;

// O texto e o destino de cada aviso: tudo o que está no sininho (Novidades) vira um aviso no telemóvel, com a mesma frase.
// Sem Deno nem rede, para se testar com o resto (src/app/core/push-message.spec.ts). As frases vêm de push-texts.ts
// (gerado das traduções da app: node scripts/make-push-texts.mjs).

type Lang = 'pt' | 'es' | 'en';
/** Os assuntos que se ligam e desligam nas Definições (a contagem diária é à parte). */
type Topic = 'vouchers' | 'meetings' | 'expenses' | 'trips' | 'ideas' | 'thoughts' | 'moments' | 'journeys' | 'tasks';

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

/** Os dados de fora da novidade que entram na frase. */
interface PushContext {
  /** O nome de quem fez (vazio se não se sabe). */
  actorName: string;
  /** O sítio da viagem a que a novidade diz respeito. */
  tripName?: string | null;
}

const TOPIC_OF: Record<string, Topic> = {
  voucher_added: 'vouchers',
  voucher_requested: 'vouchers',
  voucher_used: 'vouchers',
  voucher_done: 'vouchers',
  meeting_added: 'meetings',
  meeting_cancelled: 'meetings',
  expense: 'expenses',
  deposit: 'expenses',
  house_in: 'expenses',
  house_out: 'expenses',
  wish_added: 'ideas',
  idea_added: 'ideas',
  task_assigned: 'tasks',
  task_shared: 'tasks',
  task_done: 'tasks',
  thought: 'thoughts',
  moment_added: 'moments',
  moment_loved: 'moments',
  moment_replied: 'moments',
  journey_departed: 'journeys',
  journey_landed: 'journeys',
  journey_arrived: 'journeys',
  journey_departed_back: 'journeys',
  journey_landed_back: 'journeys',
  journey_arrived_back: 'journeys',
  journey_delayed: 'journeys',
};
// Tudo o que é de uma viagem.
for (const kind of [
  'trip_planned', 'trip_past', 'trip_drawn', 'trip_status', 'trip_dates', 'stay_added', 'stay_chosen', 'leg_added',
  'leg_chosen', 'plan_approved', 'itinerary_accepted', 'itinerary_draft', 'doc_added', 'note_added', 'photo_added',
]) {
  TOPIC_OF[kind] = 'trips';
}

const URL_OF: Record<string, string> = {
  vouchers: 'us/vouchers',
  meetings: 'availability',
  expenses: 'us/expenses',
  trips: 'us/trips',
  tasks: 'us/tasks',
  ideas: 'us/tasks',
  thoughts: 'home',
  moments: 'home',
  journeys: 'home',
  wish_added: 'us/wishlist',
  house_in: 'us/house',
  house_out: 'us/house',
};

const TITLE: Record<Topic, Record<Lang, string>> = {
  vouchers: { pt: 'Vales', es: 'Vales', en: 'Vouchers' },
  meetings: { pt: 'Encontros', es: 'Encuentros', en: 'Meet-ups' },
  expenses: { pt: 'Despesas', es: 'Gastos', en: 'Expenses' },
  trips: { pt: 'Viagens', es: 'Viajes', en: 'Trips' },
  ideas: { pt: 'Ideias e sítios', es: 'Ideas y sitios', en: 'Ideas and places' },
  thoughts: { pt: 'Um toque 💗', es: 'Un toque 💗', en: 'A little nudge 💗' },
  moments: { pt: 'Momentos 📸', es: 'Momentos 📸', en: 'Moments 📸' },
  journeys: { pt: 'A caminho 🧳', es: 'De camino 🧳', en: 'On the way 🧳' },
  tasks: { pt: 'Tarefas ✅', es: 'Tareas ✅', en: 'Tasks ✅' },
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

/** Minutos em texto curto: 30 → "30 min", 60 → "1 h", 90 → "1 h 30 min". */
function delayText(minutes: unknown): string {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}

function money(amount: unknown, lang: Lang): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const text = n.toFixed(2);
  return lang === 'en' ? `€${text}` : `${text.replace('.', ',')} €`;
}

/** Procura uma etiqueta traduzida ("transport" → "Transporte"); se não existe, devolve o valor tal como veio. */
function label(group: Readonly<Record<string, string>>, key: unknown, fallback: string): string {
  return group[String(key ?? '')] ?? fallback;
}

/** O aviso para uma novidade, ou null se esse tipo de novidade não dá aviso. */
function messageFor(activity: PushActivity, context: PushContext | string, lang: Lang): PushMessage | null {
  const topic = TOPIC_OF[activity.kind];
  const texts = PUSH_TEXTS[lang];
  const template = (texts.kinds as Record<string, string | undefined>)[activity.kind];
  if (!topic || !template) return null;
  const ctx: PushContext = typeof context === 'string' ? { actorName: context } : context;
  const d = activity.data ?? {};
  const values: Record<string, string> = {
    who: ctx.actorName || texts.theOther,
    trip: ctx.tripName || texts.aTrip,
    amount: money(d['amount'], lang),
    category: label(texts.category, d['category'], texts.category.other).toLowerCase(),
    name: String(d['name'] ?? ''),
    body: String(d['body'] ?? ''),
    title: String(d['title'] ?? ''),
    emoji: String(d['emoji'] ?? ''),
    delay: delayText(d['delay']),
    left: String(Math.max(0, Number(d['uses'] ?? 1) - Number(d['used'] ?? 0))),
    when: shortDate(d['start'], d['end'], lang),
    place: label(texts.at, d['place'], ''),
    status: label(texts.status, d['status'], ''),
    mode: label(texts.mode, d['mode'], texts.mode.other).toLowerCase(),
    direction: label(texts.direction, d['direction'] ?? 'out', texts.direction.out),
  };
  const body = template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '').replace(/\s+/g, ' ').trim();
  return { topic, title: TITLE[topic][lang], body, url: URL_OF[activity.kind] ?? URL_OF[topic] };
}

/** As novidades por ver de uma pessoa: as dos outros, desde a última vez que abriu as novidades (o número do sininho). */
function unreadFor(
  items: readonly { actor: string | null; created_at: string }[],
  me: string,
  readAt: string | null,
): number {
  return items.filter((item) => item.actor !== me && (readAt === null || item.created_at > readAt)).length;
}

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
    .select('actor, kind, data, trip_id')
    .maybeSingle();
  if (!claimed) return json({ skipped: 'já enviada ou inexistente' });

  const { data: profiles } = await admin.from('profiles').select('id, name, language, activity_read_at');
  // A viagem a que a novidade diz respeito (para dizer "Salamanca" em vez de "a viagem").
  const { data: trip } = claimed.trip_id
    ? await admin.from('trips').select('places(name)').eq('id', claimed.trip_id).maybeSingle()
    : { data: null };
  const tripName = (trip?.places as unknown as { name?: string } | null)?.name ?? null;
  const actor = profiles?.find((p) => p.id === claimed.actor);
  const recipients = (profiles ?? []).filter((p) => p.id !== claimed.actor);
  let sent = 0;

  for (const recipient of recipients) {
    const message = messageFor(claimed, { actorName: actor?.name ?? '', tripName }, (recipient.language as Lang) ?? 'pt');
    if (!message) continue;
    const { data: subscriptions } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, topics')
      .eq('user_id', recipient.id)
      .contains('topics', [message.topic]);

    // O número do sininho (as novidades por ver) vai no aviso, e o service worker da app põe-no no ícone.
    const { data: recent } = await admin.from('activity').select('actor, created_at').order('created_at', { ascending: false }).limit(200);
    const badge = unreadFor(recent ?? [], recipient.id, recipient.activity_read_at);

    // Formato que o service worker da app (Angular) mostra e abre sozinho.
    const payload = JSON.stringify({
      notification: {
        title: message.title,
        body: message.body,
        icon: 'icons/icon-192x192.png',
        tag: claimed.kind,
        data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url: message.url } } },
      },
      badge,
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
