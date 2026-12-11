// A contagem dos dias para o próximo encontro, igual à da app (Início), para o servidor a mandar sozinho. Sem Deno nem
// rede, para se testar com o resto (src/app/core/countdown.spec.ts).

export type CountdownLang = 'pt' | 'es' | 'en';

export interface Candidate {
  kind: 'meeting' | 'trip';
  /** "2026-12-14" */
  start: string;
  end: string | null;
  /** O sítio da viagem (para o texto). */
  place?: string | null;
}

export interface CountdownMessage {
  title: string;
  body: string;
}

const DAY_MS = 86_400_000;

/** Dias de calendário de `today` até `start` (negativo se já passou). */
export function daysUntil(start: string, today: string): number {
  return Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

/** O que está a decorrer ou o que começa primeiro (entre encontros e viagens com data confirmada). Sem nada, null. */
export function nextCandidate(candidates: readonly Candidate[], today: string): Candidate | null {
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
export function countdownMessage(next: Candidate | null, today: string, lang: CountdownLang): CountdownMessage | null {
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
export function localTime(now: Date, timeZone: string): { date: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts['year']}-${parts['month']}-${parts['day']}`, hour: Number(parts['hour']) };
}

export const TIME_ZONE_OF: Record<string, string> = { porto: 'Europe/Lisbon', madrid: 'Europe/Madrid' };

/** A hora a partir da qual o aviso do dia pode sair, e a hora a partir da qual já não sai (para não acordar ninguém). */
export const SEND_FROM_HOUR = 9;
export const SEND_UNTIL_HOUR = 21;

/** Já é altura de mandar o aviso de hoje a esta pessoa? (Uma vez por dia, entre as 9h e as 21h dela.) */
export function dueNow(now: Date, home: string | null, lastSentOn: string | null): { due: boolean; today: string } {
  const { date, hour } = localTime(now, TIME_ZONE_OF[home ?? ''] ?? 'Europe/Lisbon');
  return { due: hour >= SEND_FROM_HOUR && hour < SEND_UNTIL_HOUR && lastSentOn !== date, today: date };
}

export interface DueTask {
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
export function tasksDueFor(tasks: readonly DueTask[], userId: string, today: string): DueTask[] {
  return tasks.filter((t) => t.due_date === today && (!t.assignees?.length || t.assignees.includes(userId)));
}

/** O aviso da manhã das tarefas, ou null se não há nenhuma para hoje. */
export function tasksMessage(due: readonly DueTask[], lang: CountdownLang): CountdownMessage | null {
  if (!due.length) return null;
  const t = TASKS_TEXT[lang];
  const names = due.map((task) => `«${task.title}»`);
  return {
    title: t.title,
    body: due.length === 1 ? names[0] : t.many.replace('{n}', String(due.length)).replace('{list}', () => names.join(', ')),
  };
}
