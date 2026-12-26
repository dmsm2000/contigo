import { describe, expect, it } from 'vitest';
import { clockParts, endMeetingNow, expenseMeetings, instantCountdown, isMeetingOngoing, Meeting, meetingCountdown, nextEncounter, pastMeetings, togetherStats, upcomingMeetings } from './meetings.logic';
import { Trip } from './trips.logic';

const meeting = (id: string, startDate: string, endDate: string | null = null): Meeting => ({
  id,
  startDate,
  endDate,
  place: 'porto',
  note: null,
  startTime: null,
  createdBy: null,
  endedAt: null,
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
    expect(togetherStats([], [], today)).toEqual({ daysThisYear: 0, daysTotal: 0, daysSince: null, now: false });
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
    expect(stats).toEqual({ daysThisYear: 0, daysTotal: 0, daysSince: null, now: false });
  });

  it('só conta os dias do ano em curso', () => {
    const stats = togetherStats([meeting('a', '2025-12-30', '2026-01-02')], [], today);
    expect(stats.daysThisYear).toBe(2);
    expect(stats.daysTotal).toBe(4);
  });

  it('um encontro a decorrer conta até hoje e o último foi hoje', () => {
    const stats = togetherStats([meeting('a', '2026-11-14', '2026-11-18')], [], today);
    expect(stats).toEqual({ daysThisYear: 2, daysTotal: 2, daysSince: 0, now: true });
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

  it('sem hora, nunca conta em horas: nem na véspera (não há momento de chegada)', () => {
    expect(meetingCountdown(timed('2026-11-17', null), at('2026-11-16T18:30:00'))).toEqual({ phase: 'before', days: 1 });
  });

  it('sem hora, a dois dias ainda são dias', () => {
    expect(meetingCountdown(timed('2026-11-18', null), at('2026-11-16T18:30:00'))).toEqual({ phase: 'before', days: 2 });
  });
});

describe('instantCountdown', () => {
  const at = (iso: string) => new Date(iso);
  const target = at('2026-12-14T18:30:00').getTime();

  it('a menos de 24 h do instante, as horas que faltam', () => {
    expect(instantCountdown(target, '2026-12-14', at('2026-12-14T15:30:00'))).toEqual({ phase: 'soon', ms: 3 * 3600 * 1000 });
    expect(instantCountdown(target, '2026-12-14', at('2026-12-13T20:00:00'))).toEqual({ phase: 'soon', ms: (22 * 3600 + 30 * 60) * 1000 });
  });
  it('a 24 h ou mais, dias de calendário até ao dia do início (nunca menos de 1)', () => {
    expect(instantCountdown(target, '2026-12-14', at('2026-12-12T10:00:00'))).toEqual({ phase: 'before', days: 2 });
    expect(instantCountdown(target, '2026-12-14', at('2026-12-13T18:00:00'))).toEqual({ phase: 'before', days: 1 });
  });
  it('depois do instante já começou: null', () => {
    expect(instantCountdown(target, '2026-12-14', at('2026-12-14T18:30:00'))).toBeNull();
    expect(instantCountdown(target, '2026-12-14', at('2026-12-14T19:00:00'))).toBeNull();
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

describe('terminar um encontro', () => {
  const morning = new Date(2026, 10, 15, 10, 0);
  const today = '2026-11-15';
  const ended = { ...meeting('a', '2026-11-13', today), endedAt: morning.toISOString() };

  it('terminado, deixa de ser o de agora e passa logo para os que já passaram', () => {
    expect(nextEncounter([ended, meeting('b', '2026-12-01')], null, today)).toMatchObject({ meeting: { id: 'b' } });
    expect(upcomingMeetings([ended], today)).toEqual([]);
    expect(pastMeetings([ended], today)).toHaveLength(1);
  });

  it('o dia de hoje conta, mas já não estão juntos agora', () => {
    expect(togetherStats([ended], [], today)).toEqual({ daysThisYear: 3, daysTotal: 3, daysSince: 0, now: false });
  });

  it('ainda se lhe juntam despesas no próprio dia', () => {
    expect(expenseMeetings([ended], today)).toHaveLength(1);
    expect(expenseMeetings([ended], '2026-11-16')).toEqual([]);
  });

  it('os dias que faltavam caem: o último passa a ser hoje', () => {
    expect(endMeetingNow(meeting('a', '2026-11-13', '2026-11-18'), morning)).toEqual({ endDate: today, endedAt: morning.toISOString() });
    expect(endMeetingNow(meeting('a', today, '2026-11-18'), morning).endDate).toBeNull();
    expect(endMeetingNow(meeting('a', today), morning).endDate).toBeNull();
    expect(endMeetingNow(meeting('a', '2026-11-13', today), morning).endDate).toBe(today);
  });

  it('só está a decorrer entre a hora de começo e o fim', () => {
    expect(isMeetingOngoing(meeting('a', '2026-11-14', '2026-11-16'), morning)).toBe(true);
    expect(isMeetingOngoing(meeting('a', '2026-11-16'), morning)).toBe(false);
    expect(isMeetingOngoing({ ...meeting('a', today), startTime: '18:30' }, morning)).toBe(false);
    expect(isMeetingOngoing({ ...meeting('a', today), startTime: '09:00' }, morning)).toBe(true);
    expect(isMeetingOngoing(ended, morning)).toBe(false);
  });
});
