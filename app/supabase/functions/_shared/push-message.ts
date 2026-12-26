// O texto e o destino de cada aviso: tudo o que está no sininho (Novidades) vira um aviso no telemóvel, com a mesma frase.
// Sem Deno nem rede, para se testar com o resto (src/app/core/push-message.spec.ts). As frases vêm de push-texts.ts
// (gerado das traduções da app: node scripts/make-push-texts.mjs).
import { PUSH_TEXTS } from './push-texts.ts';

export type Lang = 'pt' | 'es' | 'en';
/** Os assuntos que se ligam e desligam nas Definições (a contagem diária é à parte). */
export type Topic = 'vouchers' | 'meetings' | 'expenses' | 'trips' | 'ideas' | 'thoughts' | 'moments' | 'journeys' | 'tasks';

export interface PushActivity {
  kind: string;
  data: Record<string, unknown>;
}

export interface PushMessage {
  topic: Topic;
  title: string;
  body: string;
  /** Para onde leva tocar no aviso (relativo à raiz da app). */
  url: string;
}

/** Os dados de fora da novidade que entram na frase. */
export interface PushContext {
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
export function shortDate(start: unknown, end: unknown, lang: Lang): string {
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
export function delayText(minutes: unknown): string {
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
export function messageFor(activity: PushActivity, context: PushContext | string, lang: Lang): PushMessage | null {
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
export function unreadFor(
  items: readonly { actor: string | null; created_at: string }[],
  me: string,
  readAt: string | null,
): number {
  return items.filter((item) => item.actor !== me && (readAt === null || item.created_at > readAt)).length;
}
