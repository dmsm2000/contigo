// Lógica pura dos encontros (visitas sem ser viagem) e de qual é o próximo, para o contador do Início.
import { addDays, daysUntil, todayIso } from './availability.logic';
import { Trip, TripCountdown, lastDayOf, tripCountdown } from './trips.logic';

export type MeetingPlace = 'porto' | 'madrid' | 'other';

export interface Meeting {
  id: string;
  startDate: string;
  endDate: string | null;
  place: MeetingPlace;
  note: string | null;
  /** A hora a que começa ('18:30'), se se sabe. */
  startTime: string | null;
  createdBy: string | null;
  /** Quando se deu por terminado antes da hora (instante ISO); nulo se segue só as datas. */
  endedAt: string | null;
}

export interface MeetingRow {
  id: string;
  start_date: string;
  end_date: string | null;
  at_place: MeetingPlace;
  note: string | null;
  start_time?: string | null;
  created_by: string | null;
  ended_at?: string | null;
}

export function toMeeting(row: MeetingRow): Meeting {
  return {
    id: row.id,
    startDate: row.start_date,
    endDate: row.end_date,
    place: row.at_place,
    note: row.note,
    // O Postgres devolve '18:30:00'.
    startTime: row.start_time ? row.start_time.slice(0, 5) : null,
    createdBy: row.created_by,
    endedAt: row.ended_at ?? null,
  };
}

/** Os dias de um encontro, no mesmo formato das datas de uma viagem (para a contagem e as datas escritas). */
export function meetingSpan(meeting: Pick<Meeting, 'startDate' | 'endDate'>): Pick<Trip, 'startDate' | 'endDate' | 'datePrecision'> {
  return { startDate: meeting.startDate, endDate: meeting.endDate, datePrecision: 'day' };
}

/** Para ordenar: a data e a hora (sem hora, o início do dia). */
function startKey(meeting: Pick<Meeting, 'startDate' | 'startTime'>): string {
  return `${meeting.startDate}T${meeting.startTime ?? '00:00'}`;
}

/** Já acabou: o último dia passou, ou os dois já se despediram. */
export function isMeetingOver(meeting: Pick<Meeting, 'startDate' | 'endDate' | 'endedAt'>, today: string): boolean {
  return meeting.endedAt !== null || lastDayOf(meetingSpan(meeting)) < today;
}

/** Está a decorrer agora: já começou (à hora marcada, se a tem) e ninguém o terminou. */
export function isMeetingOngoing(meeting: Meeting, now: Date): boolean {
  const today = todayIso(now);
  return !isMeetingOver(meeting, today) && meeting.startDate <= today && (meetingStartMs(meeting) ?? 0) <= now.getTime();
}

/** O que muda ao terminar um encontro agora: a hora, e o último dia passa a ser hoje se ainda faltavam dias. */
export function endMeetingNow(meeting: Pick<Meeting, 'startDate' | 'endDate'>, now: Date): Pick<Meeting, 'endDate' | 'endedAt'> {
  const today = todayIso(now);
  const cut = meeting.endDate !== null && meeting.endDate > today;
  return { endedAt: now.toISOString(), endDate: cut ? (meeting.startDate < today ? today : null) : meeting.endDate };
}

/** Os encontros a que ainda se juntam despesas: os que vêm aí e os de hoje, mesmo terminados (o bilhete da volta). */
export function expenseMeetings(meetings: readonly Meeting[], today: string): Meeting[] {
  return meetings
    .filter((meeting) => lastDayOf(meetingSpan(meeting)) >= today)
    .sort((a, b) => startKey(a).localeCompare(startKey(b)) || a.id.localeCompare(b.id));
}

/** Os encontros que ainda não acabaram (hoje ainda conta), do mais próximo para o mais distante. */
export function upcomingMeetings(meetings: readonly Meeting[], today: string): Meeting[] {
  return meetings
    .filter((meeting) => !isMeetingOver(meeting, today))
    .sort((a, b) => startKey(a).localeCompare(startKey(b)) || a.id.localeCompare(b.id));
}

/** Os encontros que já acabaram, do mais recente para o mais antigo. */
export function pastMeetings(meetings: readonly Meeting[], today: string): Meeting[] {
  return meetings
    .filter((meeting) => isMeetingOver(meeting, today))
    .sort((a, b) => startKey(b).localeCompare(startKey(a)) || a.id.localeCompare(b.id));
}

export type NextEncounter = { kind: 'meeting'; meeting: Meeting } | { kind: 'trip'; trip: Trip };

/**
 * O próximo momento em que os dois estão juntos: o que está a decorrer, ou senão o que começa primeiro,
 * entre os encontros e a viagem ativa (só se as datas dela já estiverem confirmadas). Sem nada, null.
 */
export function nextEncounter(meetings: readonly Meeting[], trip: Trip | null, today: string): NextEncounter | null {
  const candidates: { start: string; value: NextEncounter }[] = upcomingMeetings(meetings, today).map((meeting) => ({
    start: startKey(meeting),
    value: { kind: 'meeting', meeting },
  }));
  if (trip && trip.datesConfirmed && lastDayOf(trip) >= today) {
    candidates.push({ start: `${trip.startDate}T00:00`, value: { kind: 'trip', trip } });
  }
  if (!candidates.length) return null;
  // Ao empatar, a viagem ganha (é o que se quer destacar).
  candidates.sort((a, b) => a.start.localeCompare(b.start) || (a.value.kind === 'trip' ? -1 : 1));
  const ongoing = candidates.find((candidate) => candidate.start.slice(0, 10) <= today);
  return (ongoing ?? candidates[0]).value;
}

export interface TogetherStats {
  /** Quantos dias deste ano já passaram juntos (até hoje). */
  daysThisYear: number;
  /** Todos os dias juntos de sempre (até hoje). */
  daysTotal: number;
  /** Há quantos dias foi o último dia juntos (0 = hoje); null se ainda não há nenhum. */
  daysSince: number | null;
  /** Estão juntos agora: há um encontro ou viagem de hoje que ainda não terminou. */
  now: boolean;
}

/**
 * Os dias juntos: os dos encontros e os das viagens feitas a dois com o dia exato (as antigas, só com o mês, não dizem
 * quantos dias foram). Os dias que se sobrepõem contam uma vez, e só contam os que já passaram.
 */
export function togetherStats(
  meetings: readonly Meeting[],
  trips: readonly Pick<Trip, 'status' | 'withPartner' | 'datePrecision' | 'startDate' | 'endDate'>[],
  today: string,
): TogetherStats {
  const spans: { from: string; to: string; ended?: boolean }[] = meetings.map((meeting) => ({
    from: meeting.startDate,
    to: lastDayOf(meetingSpan(meeting)),
    ended: meeting.endedAt !== null,
  }));
  for (const trip of trips) {
    const counts = trip.withPartner && trip.datePrecision === 'day' && ['past', 'closed', 'ongoing'].includes(trip.status);
    if (counts) spans.push({ from: trip.startDate, to: lastDayOf(trip) });
  }

  const year = today.slice(0, 4);
  const days = new Set<string>();
  const all = new Set<string>();
  let last: string | null = null;
  let now = false;
  for (const span of spans) {
    if (span.from > today) continue;
    if (span.to >= today && !span.ended) now = true;
    const to = span.to < today ? span.to : today;
    if (last === null || to > last) last = to;
    for (let day = span.from; day <= to; day = addDays(day, 1)) {
      all.add(day);
      if (day.startsWith(year)) days.add(day);
    }
  }
  return { daysThisYear: days.size, daysTotal: all.size, daysSince: last === null ? null : daysUntil(today, last), now };
}

const DAY_MS = 86_400_000;

/**
 * O contador até a um instante conhecido (a hora de chegada): a menos de 24 h, as horas e minutos que faltam; a 24 h ou
 * mais, dias de calendário até ao dia do início. Se o instante já passou, null (já começou). Sem hora de chegada não se
 * conta em horas: um dia sem hora conhecida não tem um "momento" até ao qual contar.
 */
export function instantCountdown(targetMs: number, startDate: string, now: Date): { phase: 'soon'; ms: number } | { phase: 'before'; days: number } | null {
  const diff = targetMs - now.getTime();
  if (diff <= 0) return null;
  if (diff < DAY_MS) return { phase: 'soon', ms: diff };
  return { phase: 'before', days: Math.max(1, daysUntil(startDate, todayIso(now))) };
}

/** O instante (hora local) em que o encontro começa; null se não tem hora. */
export function meetingStartMs(meeting: Pick<Meeting, 'startDate' | 'startTime'>): number | null {
  if (!meeting.startTime) return null;
  const [year, month, day] = meeting.startDate.split('-').map(Number);
  const [hour, minute] = meeting.startTime.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime();
}

/** Como o contador de um encontro ou viagem: dias, ou (a menos de 24 h da chegada) as horas, minutos e segundos que faltam. */
export type MeetingCountdown = TripCountdown | { phase: 'soon'; ms: number };

export function meetingCountdown(meeting: Meeting, now: Date): MeetingCountdown {
  const start = meetingStartMs(meeting);
  // Com a hora da chegada, conta até esse momento; sem ela, só por dias (nunca até à meia-noite).
  const counted = start === null ? null : instantCountdown(start, meeting.startDate, now);
  return counted ?? tripCountdown(meetingSpan(meeting), todayIso(now));
}

/** Horas, minutos e segundos de um intervalo (por baixo). */
export function clockParts(ms: number): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}
