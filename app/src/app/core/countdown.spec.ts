import { describe, expect, it } from 'vitest';
import { Candidate, countdownMessage, daysUntil, dueNow, localTime, nextCandidate, tasksDueFor, tasksMessage } from '../../../supabase/functions/_shared/countdown';

const meeting = (start: string, end: string | null = null): Candidate => ({ kind: 'meeting', start, end });
const trip = (start: string, end: string | null, place = 'Salamanca'): Candidate => ({ kind: 'trip', start, end, place });

describe('daysUntil', () => {
  it('conta dias de calendário', () => {
    expect(daysUntil('2026-12-14', '2026-12-02')).toBe(12);
    expect(daysUntil('2026-12-02', '2026-12-02')).toBe(0);
    expect(daysUntil('2026-12-01', '2026-12-02')).toBe(-1);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });
});

describe('nextCandidate', () => {
  it('o que começa primeiro; o que está a decorrer ganha; o que já acabou fica de fora', () => {
    expect(nextCandidate([meeting('2026-12-20'), trip('2026-12-10', '2026-12-12')], '2026-12-02')?.kind).toBe('trip');
    expect(nextCandidate([meeting('2026-12-20'), meeting('2026-12-05', '2026-12-08')], '2026-12-06')?.start).toBe('2026-12-05');
    expect(nextCandidate([meeting('2026-11-20', '2026-11-22')], '2026-12-02')).toBeNull();
    expect(nextCandidate([], '2026-12-02')).toBeNull();
  });
});

describe('countdownMessage', () => {
  it('os dias que faltam, no plural e no singular', () => {
    expect(countdownMessage(meeting('2026-12-14'), '2026-12-02', 'pt')).toEqual({ title: 'Faltam 12 dias', body: 'Para o vosso encontro (14 dez).' });
    expect(countdownMessage(meeting('2026-12-03'), '2026-12-02', 'pt')?.title).toBe('Falta 1 dia');
  });
  it('uma viagem diz para onde', () => {
    expect(countdownMessage(trip('2026-12-05', '2026-12-07'), '2026-12-02', 'pt')).toEqual({ title: 'Faltam 3 dias', body: 'Para a viagem a Salamanca (5 dez).' });
    expect(countdownMessage(trip('2026-12-05', null), '2026-12-02', 'en')?.body).toBe('Until your trip to Salamanca (5 Dec).');
  });
  it('no próprio dia, apaga o número', () => {
    expect(countdownMessage(meeting('2026-12-02'), '2026-12-02', 'pt')).toEqual({ title: 'Hoje é o dia! 🎉', body: 'O vosso encontro é hoje.' });
    expect(countdownMessage(trip('2026-12-02', null), '2026-12-02', 'es')?.body).toBe('El viaje a Salamanca empieza hoy.');
  });
  it('sem nada marcado, ou já a decorrer, não há aviso', () => {
    expect(countdownMessage(null, '2026-12-02', 'pt')).toBeNull();
    expect(countdownMessage(meeting('2026-12-01', '2026-12-05'), '2026-12-02', 'pt')).toBeNull();
  });
});

describe('localTime e dueNow', () => {
  it('a hora de cada casa (Madrid está uma hora à frente do Porto no inverno)', () => {
    const at = new Date('2026-12-02T08:30:00Z');
    expect(localTime(at, 'Europe/Lisbon')).toEqual({ date: '2026-12-02', hour: 8 });
    expect(localTime(at, 'Europe/Madrid')).toEqual({ date: '2026-12-02', hour: 9 });
  });
  it('a data muda com o fuso à meia-noite', () => {
    expect(localTime(new Date('2026-12-02T23:30:00Z'), 'Europe/Madrid').date).toBe('2026-12-03');
  });
  it('só depois das 9h, antes das 21h, e uma vez por dia', () => {
    expect(dueNow(new Date('2026-12-02T08:30:00Z'), 'porto', null).due).toBe(false);
    expect(dueNow(new Date('2026-12-02T08:30:00Z'), 'madrid', null).due).toBe(true);
    expect(dueNow(new Date('2026-12-02T09:05:00Z'), 'porto', '2026-12-01').due).toBe(true);
    expect(dueNow(new Date('2026-12-02T09:05:00Z'), 'porto', '2026-12-02').due).toBe(false);
    expect(dueNow(new Date('2026-12-02T21:30:00Z'), 'porto', null).due).toBe(false);
  });
  it('sem casa definida, usa a hora de Lisboa', () => {
    expect(dueNow(new Date('2026-12-02T09:00:00Z'), null, null)).toEqual({ due: true, today: '2026-12-02' });
  });
});

describe('tarefas com prazo hoje', () => {
  const task = (title: string, assignees: string[], due_date: string | null = '2026-12-11') => ({ title, assignees, due_date });
  const tasks = [
    task('minha', ['eu']),
    task('dos dois', ['eu', 'ela']),
    task('sem ninguém', []),
    task('dela', ['ela']),
    task('amanhã', ['eu'], '2026-12-12'),
    task('sem prazo', ['eu'], null),
  ];

  it('as minhas, as dos dois e as que ninguém agarrou', () => {
    expect(tasksDueFor(tasks, 'eu', '2026-12-11').map((t) => t.title)).toEqual(['minha', 'dos dois', 'sem ninguém']);
  });

  it('o aviso, com uma ou várias', () => {
    expect(tasksMessage([], 'pt')).toBeNull();
    expect(tasksMessage([task('Reservar', [])], 'pt')).toEqual({ title: 'Prazo hoje ✅', body: '«Reservar»' });
    expect(tasksMessage([task('A', []), task('B', [])], 'es')?.body).toBe('2 tareas para hoy: «A», «B»');
  });
});
