// "A caminho": lógica pura de quem viaja e vai avisando onde está (saiu, já está na cidade, chegou, vai atrasado).
// Sem Angular nem rede, para se testar facilmente.
import { CITIES } from './weather.logic';
import type { Meeting, MeetingPlace } from './meetings.logic';
import { meetingStartMs } from './meetings.logic';
import { isValidZone } from './timezone.logic';
import { Leg, LegMode, tripArrivalMs } from './trip-plan.logic';
import { isDone, lastDayOf, Trip } from './trips.logic';

export type JourneyDirection = 'out' | 'back';

export interface JourneyRow {
  id: string;
  user_id: string;
  trip_id: string | null;
  meeting_id: string | null;
  direction: JourneyDirection;
  departed_at: string | null;
  landed_at: string | null;
  arrived_at: string | null;
  delay_min: number;
  eta_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Journey {
  id: string;
  userId: string;
  tripId: string | null;
  meetingId: string | null;
  direction: JourneyDirection;
  departedAt: string | null;
  landedAt: string | null;
  arrivedAt: string | null;
  /** Minutos de atraso, somados. */
  delayMin: number;
  /** A chegada prevista, já com o atraso (se o roteiro tem a hora). */
  etaAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toJourney(row: JourneyRow): Journey {
  return {
    id: row.id,
    userId: row.user_id,
    tripId: row.trip_id,
    meetingId: row.meeting_id,
    direction: row.direction,
    departedAt: row.departed_at,
    landedAt: row.landed_at,
    arrivedAt: row.arrived_at,
    delayMin: row.delay_min,
    etaAt: row.eta_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Em que passo está: ainda não saiu, a caminho, já na cidade, ou chegou. */
export type JourneyStage = 'idle' | 'departed' | 'landed' | 'arrived';

export function stageOf(journey: Pick<Journey, 'departedAt' | 'landedAt' | 'arrivedAt'> | null | undefined): JourneyStage {
  if (!journey) return 'idle';
  if (journey.arrivedAt) return 'arrived';
  if (journey.landedAt) return 'landed';
  if (journey.departedAt) return 'departed';
  return 'idle';
}

/** Os atrasos que se somam com um toque (em minutos); o total nunca passa de um dia. */
export const DELAY_STEPS: readonly number[] = [15, 30, 60];
export const MAX_DELAY_MIN = 1440;

/** Minutos em texto curto: 30 → "30 min", 60 → "1 h", 90 → "1 h 30 min". */
export function delayText(minutes: unknown): string {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}

/** O atraso total depois de somar mais `extra` minutos (dentro do limite). */
export function addDelay(current: number, extra: number): number {
  return Math.min(MAX_DELAY_MIN, Math.max(0, current + extra));
}

/** A chegada prevista com o atraso: a hora do roteiro mais os minutos. Sem hora prevista, não se sabe. */
export function etaWith(plannedMs: number | null, delayMin: number): number | null {
  return plannedMs === null ? null : plannedMs + delayMin * 60_000;
}

/** Um destino a que se vai: uma viagem ou um encontro, num sentido. */
export interface JourneyTarget {
  kind: 'trip' | 'meeting';
  id: string;
  direction: JourneyDirection;
  /** A chegada prevista do roteiro (só na ida; em ms), se se sabe. */
  plannedMs: number | null;
  /** O fuso do destino, para escrever a hora prevista (ou nulo: o do telemóvel). */
  zone: string | null;
  /** O meio de transporte escolhido (decide se é "aterrei" ou "cheguei à cidade"). */
  mode: LegMode | null;
}

/** Quem viaja num encontro: todos se é noutro sítio (ou não se sabe onde moram); senão, só quem não mora lá. */
export function travelsToMeeting(place: MeetingPlace, home: 'porto' | 'madrid' | null): boolean {
  return place === 'other' || home === null || place !== home;
}

export function zoneOfPlace(place: MeetingPlace): string | null {
  return place === 'other' ? null : CITIES[place].timeZone;
}

/** Hoje é dia de ida (o primeiro) ou de volta (o último)? Um dia só pode ser os dois. */
export function travelDays(startDate: string, lastDay: string, today: string): JourneyDirection[] {
  const out: JourneyDirection[] = [];
  if (today === startDate) out.push('out');
  if (today === lastDay) out.push('back');
  return out;
}

/**
 * Para onde há deslocação hoje (a ida no primeiro dia, a volta no último): as viagens com dias marcados e os encontros
 * a que tenho de ir. A hora prevista de chegada vem do roteiro (na viagem) ou da hora do encontro.
 */
export function targetsToday(input: {
  trips: readonly Trip[];
  meetings: readonly Meeting[];
  legsOf: (tripId: string) => readonly Leg[];
  today: string;
  home: 'porto' | 'madrid' | null;
}): JourneyTarget[] {
  const targets: JourneyTarget[] = [];
  for (const trip of input.trips) {
    if (isDone(trip) || trip.datePrecision !== 'day') continue;
    const legs = input.legsOf(trip.id);
    for (const direction of travelDays(trip.startDate, lastDayOf(trip), input.today)) {
      const chosen = legs.find((leg) => leg.direction === direction && leg.chosen);
      targets.push({
        kind: 'trip',
        id: trip.id,
        direction,
        plannedMs: direction === 'out' ? tripArrivalMs(legs, trip.startDate) : null,
        zone: isValidZone(chosen?.toZone) ? chosen.toZone : null,
        mode: chosen?.mode ?? null,
      });
    }
  }
  for (const meeting of input.meetings) {
    if (!travelsToMeeting(meeting.place, input.home)) continue;
    const last = meeting.endDate ?? meeting.startDate;
    for (const direction of travelDays(meeting.startDate, last, input.today)) {
      // Terminado, já só falta voltar.
      if (direction === 'out' && meeting.endedAt) continue;
      targets.push({
        kind: 'meeting',
        id: meeting.id,
        direction,
        plannedMs: direction === 'out' ? meetingStartMs(meeting) : null,
        zone: zoneOfPlace(meeting.place),
        mode: null,
      });
    }
  }
  return targets;
}

/** O deslocamento de um alvo: a linha que lhe corresponde, se já há. */
export function journeyOf(journeys: readonly Journey[], userId: string | null, target: Pick<JourneyTarget, 'kind' | 'id' | 'direction'>): Journey | null {
  if (!userId) return null;
  return (
    journeys.find(
      (journey) =>
        journey.userId === userId &&
        journey.direction === target.direction &&
        (target.kind === 'trip' ? journey.tripId === target.id : journey.meetingId === target.id),
    ) ?? null
  );
}

/** Quanto tempo depois de chegar o "já chegou" ainda se mostra ao outro (3 horas). */
export const ARRIVED_SHOWN_MS = 3 * 3600 * 1000;
/** Uma deslocação com mais de 36 horas já não interessa a ninguém. */
export const JOURNEY_MAX_AGE_MS = 36 * 3600 * 1000;

/** As deslocações do outro que vale a pena mostrar agora: em curso, ou chegadas há pouco. A mais recente primeiro. */
export function activeOf(journeys: readonly Journey[], userId: string | null, now: number): Journey[] {
  return journeys
    .filter((journey) => journey.userId === userId && stageOf(journey) !== 'idle')
    .filter((journey) => {
      if (now - Date.parse(journey.updatedAt) > JOURNEY_MAX_AGE_MS) return false;
      return !journey.arrivedAt || now - Date.parse(journey.arrivedAt) <= ARRIVED_SHOWN_MS;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** O botão de "aterrei" só faz sentido de avião (ou quando não se sabe); nos outros é "cheguei à cidade". */
export function landsByPlane(mode: LegMode | null): boolean {
  return mode === null || mode === 'flight';
}
