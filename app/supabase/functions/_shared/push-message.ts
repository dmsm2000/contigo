// O texto e o destino de cada aviso. Sem Deno nem rede, para se testar com o resto (src/app/core/push-message.spec.ts).

export type Lang = 'pt' | 'es' | 'en';
export type Topic = 'vouchers' | 'meetings' | 'expenses';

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

function money(amount: unknown, lang: Lang): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const text = n.toFixed(2).replace(/\.00$/, '');
  return lang === 'en' ? `€${text}` : `${text.replace('.', ',')} €`;
}

/** O aviso para uma novidade, ou null se esse tipo de novidade não dá aviso. */
export function messageFor(activity: PushActivity, actorName: string, lang: Lang): PushMessage | null {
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
