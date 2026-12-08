import { describe, expect, it } from 'vitest';
import {
  activeOf,
  addDelay,
  delayText,
  etaWith,
  Journey,
  journeyOf,
  landsByPlane,
  stageOf,
  targetsToday,
  travelDays,
  travelsToMeeting,
} from './journey.logic';
import type { Meeting } from './meetings.logic';
import type { Leg } from './trip-plan.logic';
import type { Trip } from './trips.logic';

const journey = (extra: Partial<Journey> = {}): Journey => ({
  id: 'j1',
  userId: 'u1',
  tripId: 't1',
  meetingId: null,
  direction: 'out',
  departedAt: null,
  landedAt: null,
  arrivedAt: null,
  delayMin: 0,
  etaAt: null,
  createdAt: '2026-12-10T08:00:00Z',
  updatedAt: '2026-12-10T08:00:00Z',
  ...extra,
});

describe('passos', () => {
  it('o passo é o último que se deu', () => {
    expect(stageOf(null)).toBe('idle');
    expect(stageOf(journey())).toBe('idle');
    expect(stageOf(journey({ departedAt: 'x' }))).toBe('departed');
    expect(stageOf(journey({ departedAt: 'x', landedAt: 'y' }))).toBe('landed');
    expect(stageOf(journey({ departedAt: 'x', landedAt: 'y', arrivedAt: 'z' }))).toBe('arrived');
    // Pode saltar-se um passo: chegar sem avisar que aterrou.
    expect(stageOf(journey({ arrivedAt: 'z' }))).toBe('arrived');
  });

  it('o atraso soma-se, com limite de um dia, e escreve-se curto', () => {
    expect(addDelay(0, 15)).toBe(15);
    expect(addDelay(45, 60)).toBe(105);
    expect(addDelay(1430, 60)).toBe(1440);
    expect([delayText(30), delayText(60), delayText(90), delayText(0)]).toEqual(['30 min', '1 h', '1 h 30 min', '0 min']);
  });

  it('a chegada prevista leva o atraso; sem hora no roteiro, não há', () => {
    expect(etaWith(1_000_000, 30)).toBe(1_000_000 + 30 * 60_000);
    expect(etaWith(null, 30)).toBeNull();
  });

  it('"aterrei" só de avião (ou sem saber o meio)', () => {
    expect([landsByPlane(null), landsByPlane('flight'), landsByPlane('train'), landsByPlane('car')]).toEqual([true, true, false, false]);
  });
});

describe('dias de deslocação', () => {
  it('ida no primeiro dia, volta no último, os dois num dia só', () => {
    expect(travelDays('2026-12-10', '2026-12-12', '2026-12-10')).toEqual(['out']);
    expect(travelDays('2026-12-10', '2026-12-12', '2026-12-12')).toEqual(['back']);
    expect(travelDays('2026-12-10', '2026-12-12', '2026-12-11')).toEqual([]);
    expect(travelDays('2026-12-10', '2026-12-10', '2026-12-10')).toEqual(['out', 'back']);
  });

  it('num encontro viaja quem não mora lá (os dois se é noutro sítio ou não se sabe)', () => {
    expect(travelsToMeeting('porto', 'madrid')).toBe(true);
    expect(travelsToMeeting('porto', 'porto')).toBe(false);
    expect(travelsToMeeting('other', 'porto')).toBe(true);
    expect(travelsToMeeting('madrid', null)).toBe(true);
  });
});

describe('o que há hoje', () => {
  const trip = { id: 't1', status: 'planned', startDate: '2026-12-10', endDate: '2026-12-12', datePrecision: 'day' } as unknown as Trip;
  const meeting = { id: 'm1', startDate: '2026-12-10', endDate: null, place: 'porto', startTime: '18:30' } as unknown as Meeting;
  const legs: Leg[] = [
    { id: 'l', tripId: 't1', origin: 'x', direction: 'out', departsOn: '2026-12-10', departsTime: '07:00', arrivesTime: '08:30', fromZone: null, toZone: 'Europe/Madrid', mode: 'flight', minutes: null, priceEur: null, note: null, chosen: true },
  ];

  it('viagem: ida no primeiro dia, com a hora prevista e o meio; encontro: só quem não mora lá', () => {
    const base = { trips: [trip], meetings: [meeting], legsOf: () => legs, today: '2026-12-10' };
    const mine = targetsToday({ ...base, home: 'madrid' });
    expect(mine.map((t) => `${t.kind}:${t.direction}`)).toEqual(['trip:out', 'meeting:out', 'meeting:back']); // o encontro de um dia só tem ida e volta
    expect(mine[0]).toMatchObject({ zone: 'Europe/Madrid', mode: 'flight' });
    expect(mine[0].plannedMs).not.toBeNull();
    expect(mine[1].zone).toBe('Europe/Lisbon');
    // Em casa dele, ele não viaja para o encontro.
    expect(targetsToday({ ...base, home: 'porto' }).map((t) => t.kind)).toEqual(['trip']);
    // Um dia sem nada.
    expect(targetsToday({ ...base, today: '2026-12-11', home: 'madrid' })).toEqual([]);
    // Uma viagem já feita ou só com mês não conta.
    expect(targetsToday({ ...base, trips: [{ ...trip, status: 'past' } as Trip], meetings: [], home: null })).toEqual([]);
    expect(targetsToday({ ...base, trips: [{ ...trip, datePrecision: 'month' } as Trip], meetings: [], home: null })).toEqual([]);
  });

  it('acha a linha de cada pessoa por alvo e sentido', () => {
    const rows = [journey(), journey({ id: 'j2', userId: 'u2' }), journey({ id: 'j3', direction: 'back' })];
    expect(journeyOf(rows, 'u1', { kind: 'trip', id: 't1', direction: 'out' })?.id).toBe('j1');
    expect(journeyOf(rows, 'u2', { kind: 'trip', id: 't1', direction: 'out' })?.id).toBe('j2');
    expect(journeyOf(rows, 'u1', { kind: 'meeting', id: 't1', direction: 'out' })).toBeNull();
    expect(journeyOf(rows, null, { kind: 'trip', id: 't1', direction: 'out' })).toBeNull();
  });
});

describe('o que se mostra ao outro', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  it('em curso mostra-se; chegado só durante 3 horas; antigo não', () => {
    const going = journey({ departedAt: '2026-12-10T10:00:00Z', updatedAt: '2026-12-10T10:00:00Z' });
    const justArrived = journey({ id: 'a', departedAt: 'x', arrivedAt: '2026-12-10T11:00:00Z', updatedAt: '2026-12-10T11:00:00Z' });
    const arrivedLongAgo = journey({ id: 'b', departedAt: 'x', arrivedAt: '2026-12-10T07:00:00Z', updatedAt: '2026-12-10T07:00:00Z' });
    const stale = journey({ id: 'c', departedAt: 'x', updatedAt: '2026-12-08T07:00:00Z' });
    const idle = journey({ id: 'd' });
    expect(activeOf([going, justArrived, arrivedLongAgo, stale, idle], 'u1', now).map((j) => j.id)).toEqual(['a', 'j1']);
    expect(activeOf([going], 'u2', now)).toEqual([]);
  });
});
