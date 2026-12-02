import { describe, expect, it } from 'vitest';
import { badgeNumber, clockParts, Meeting, meetingCountdown, nextEncounter, pastMeetings, soonUntilDay, togetherStats, upcomingMeetings } from './meetings.logic';
import { Trip } from './trips.logic';

const meeting = (id: string, startDate: string, endDate: string | null = null): Meeting => ({
  id,
  startDate,
  endDate,
  place: 'porto',
  note: null,
  startTime: null,
  createdBy: null,
});

const trip = (startDate: string, endDate: string | null, datesConfirmed = true) =>
  ({ id: 't', startDate, endDate, datePrecision: 'day', datesConfirmed }) as Trip;

describe('upcomingMeetings', () => {
  it('ignora os que já acabaram e ordena pelo começo', () => {
    const list = [meeting('c', '2026-12-20'), meeting('a', '2026-11-01'), meeting('b', '2026-12-01', '2026-12-03')];
    expect(upcomingMeetings(list, '2026-11-15').map((m) => m.id)).toEqual(['b', 'c']);
  });

  it('um encontro a decorrer ainda conta', () => {
    expect(upcomingMeetings([meeting('a', '2026-11-14', '2026-11-16')], '2026-11-15')).toHaveLength(1);
  });
});

describe('nextEncounter', () => {
  const today = '2026-11-15';

  it('sem nada, não há próximo', () => {
    expect(nextEncounter([], null, today)).toBeNull();
  });

  it('um encontro antes da viagem ganha', () => {
    const next = nextEncounter([meeting('a', '2026-11-28')], trip('2026-12-05', '2026-12-08'), today);
    expect(next).toMatchObject({ kind: 'meeting' });
  });

  it('a viagem antes do encontro ganha', () => {
    const next = nextEncounter([meeting('a', '2026-12-20')], trip('2026-12-05', '2026-12-08'), today);
    expect(next).toMatchObject({ kind: 'trip' });
  });

  it('uma viagem com as datas por confirmar não conta', () => {
    expect(nextEncounter([], trip('2026-12-05', null, false), today)).toBeNull();
    expect(nextEncounter([meeting('a', '2026-12-20')], trip('2026-12-05', null, false), today)).toMatchObject({ kind: 'meeting' });
  });

  it('o que está a decorrer passa à frente do que vem aí', () => {
    const next = nextEncounter([meeting('a', '2026-11-14', '2026-11-16'), meeting('b', '2026-11-20')], null, today);
    expect(next).toMatchObject({ kind: 'meeting', meeting: { id: 'a' } });
  });
});

describe('togetherStats', () => {
  const today = '2026-11-15';
  const past = (startDate: string, endDate: string | null, extra: Partial<Trip> = {}) =>
    ({ status: 'past', withPartner: true, datePrecision: 'day', startDate, endDate, ...extra }) as Trip;

  it('sem nada, zero dias e sem último encontro', () => {
    expect(togetherStats([], [], today)).toEqual({ daysThisYear: 0, daysTotal: 0, daysSince: null });
  });

  it('soma os dias dos encontros e das viagens, sem contar duas vezes os que se sobrepõem', () => {
    const stats = togetherStats([meeting('a', '2026-11-01', '2026-11-03')], [past('2026-11-03', '2026-11-05')], today);
    expect(stats.daysThisYear).toBe(5);
    expect(stats.daysSince).toBe(10);
  });

  it('ignora o que ainda vem aí, as viagens sem o outro e as só com o mês', () => {
    const stats = togetherStats(
      [meeting('a', '2026-12-01', '2026-12-03')],
      [past('2026-05-01', '2026-05-04', { withPartner: false }), past('2026-06-01', null, { datePrecision: 'month' })],
      today,
    );
    expect(stats).toEqual({ daysThisYear: 0, daysTotal: 0, daysSince: null });
  });

  it('só conta os dias do ano em curso', () => {
    const stats = togetherStats([meeting('a', '2025-12-30', '2026-01-02')], [], today);
    expect(stats.daysThisYear).toBe(2);
    expect(stats.daysTotal).toBe(4);
  });

  it('um encontro a decorrer conta até hoje e o último foi hoje', () => {
    const stats = togetherStats([meeting('a', '2026-11-14', '2026-11-18')], [], today);
    expect(stats).toEqual({ daysThisYear: 2, daysTotal: 2, daysSince: 0 });
  });
});

describe('meetingCountdown', () => {
  const timed = (startDate: string, startTime: string | null): Meeting => ({ ...meeting('t', startDate), startTime });
  const at = (iso: string) => new Date(iso);

  it('com hora e a menos de 24 h, conta as horas que faltam', () => {
    const count = meetingCountdown(timed('2026-11-16', '18:30'), at('2026-11-16T15:18:15'));
    expect(count).toEqual({ phase: 'soon', ms: (3 * 3600 + 11 * 60 + 45) * 1000 });
  });

  it('amanhã de manhã, visto ao fim do dia, ainda são horas', () => {
    const count = meetingCountdown(timed('2026-11-17', '09:00'), at('2026-11-16T20:00:00'));
    expect(count).toEqual({ phase: 'soon', ms: 13 * 3600 * 1000 });
  });

  it('a 24 h ou mais, são dias de calendário', () => {
    expect(meetingCountdown(timed('2026-11-18', '09:00'), at('2026-11-16T09:00:00'))).toEqual({ phase: 'before', days: 2 });
  });

  it('depois da hora, o encontro está a decorrer', () => {
    const count = meetingCountdown({ ...timed('2026-11-16', '18:30'), endDate: '2026-11-17' }, at('2026-11-16T19:00:00'));
    expect(count).toEqual({ phase: 'during', day: 1, total: 2 });
  });

  it('sem hora, conta por dias', () => {
    expect(meetingCountdown(timed('2026-11-20', null), at('2026-11-16T10:00:00'))).toEqual({ phase: 'before', days: 4 });
  });

  it('sem hora, no dia anterior passa a contar as horas até à meia-noite do dia do encontro', () => {
    const count = meetingCountdown(timed('2026-11-17', null), at('2026-11-16T18:30:00'));
    expect(count).toEqual({ phase: 'soon', ms: (5 * 3600 + 30 * 60) * 1000 });
  });

  it('sem hora, a dois dias ainda são dias', () => {
    expect(meetingCountdown(timed('2026-11-18', null), at('2026-11-16T18:30:00'))).toEqual({ phase: 'before', days: 2 });
  });
});

describe('soonUntilDay', () => {
  it('a menos de 24 h do início do dia, devolve o que falta; fora disso, nada', () => {
    expect(soonUntilDay('2026-11-17', new Date('2026-11-16T23:00:00'))).toEqual({ phase: 'soon', ms: 3600 * 1000 });
    expect(soonUntilDay('2026-11-17', new Date('2026-11-15T23:00:00'))).toBeNull();
    expect(soonUntilDay('2026-11-17', new Date('2026-11-17T00:00:00'))).toBeNull();
  });
});

describe('clockParts', () => {
  it('separa horas, minutos e segundos', () => {
    expect(clockParts((3 * 3600 + 5 * 60 + 9) * 1000 + 400)).toEqual({ h: 3, m: 5, s: 9 });
  });
});

describe('pastMeetings', () => {
  it('só os que já acabaram, do mais recente para o mais antigo', () => {
    const list = [meeting('a', '2026-10-01'), meeting('b', '2026-11-10', '2026-11-12'), meeting('c', '2026-12-01'), meeting('d', '2026-11-14', '2026-11-16')];
    expect(pastMeetings(list, '2026-11-15').map((m) => m.id)).toEqual(['b', 'a']);
  });
});

describe('badgeNumber', () => {
  const at = (iso: string) => new Date(iso);
  it('os dias que faltam, e nas últimas 24 h as horas (1 na última hora)', () => {
    expect(badgeNumber({ kind: 'meeting', meeting: meeting('a', '2026-12-14') }, at('2026-12-02T10:00:00'))).toBe(12);
    expect(badgeNumber({ kind: 'meeting', meeting: { ...meeting('a', '2026-12-03'), startTime: '09:00' } }, at('2026-12-02T20:30:00'))).toBe(12);
    expect(badgeNumber({ kind: 'meeting', meeting: { ...meeting('a', '2026-12-02'), startTime: '21:00' } }, at('2026-12-02T20:30:00'))).toBe(1);
  });
  it('uma viagem sem hora conta até à meia-noite do primeiro dia', () => {
    expect(badgeNumber({ kind: 'trip', trip: trip('2026-12-03', '2026-12-05') }, at('2026-12-02T18:00:00'))).toBe(6);
    expect(badgeNumber({ kind: 'trip', trip: trip('2026-12-10', '2026-12-12') }, at('2026-12-02T18:00:00'))).toBe(8);
  });
  it('juntos, ou sem nada marcado, não há número', () => {
    expect(badgeNumber({ kind: 'trip', trip: trip('2026-12-01', '2026-12-05') }, at('2026-12-02T18:00:00'))).toBeNull();
    expect(badgeNumber(null, at('2026-12-02T18:00:00'))).toBeNull();
  });
});
