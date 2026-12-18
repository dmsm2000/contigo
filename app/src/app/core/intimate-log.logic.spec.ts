import { describe, expect, it } from 'vitest';
import { applyDelta, beatsRecord, logStats, monthGrid, shiftMonth } from './intimate-log.logic';

const entries = [
  { day: '2026-11-30', times: 3 },
  { day: '2026-12-02', times: 1 },
  { day: '2026-12-10', times: 3 },
  { day: '2026-12-18', times: 2 },
  { day: '2025-12-31', times: 1 },
];

describe('contador do Quarto', () => {
  it('o dia, o mês, o ano, o total e o recorde (no empate, o primeiro)', () => {
    expect(logStats(entries, '2026-12-18')).toEqual({ day: 2, month: 6, year: 9, total: 10, record: { day: '2026-11-30', times: 3 } });
    expect(logStats([], '2026-12-18')).toEqual({ day: 0, month: 0, year: 0, total: 0, record: null });
  });

  it('somar e tirar; a zero o dia sai; nunca abaixo de zero', () => {
    expect(applyDelta(entries, '2026-12-18', 1).find((e) => e.day === '2026-12-18')?.times).toBe(3);
    expect(applyDelta([{ day: '2026-12-18', times: 1 }], '2026-12-18', -1)).toEqual([]);
    expect(applyDelta([], '2026-12-18', -1)).toEqual([]);
    expect(applyDelta([], '2026-12-17', 1)).toEqual([{ day: '2026-12-17', times: 1 }]);
  });

  it('bater o recorde é passá-lo, não igualá-lo', () => {
    expect(beatsRecord({ day: 'a', times: 3 }, { day: 'b', times: 4 })).toBe(true);
    expect(beatsRecord({ day: 'a', times: 3 }, { day: 'a', times: 3 })).toBe(false);
    expect(beatsRecord(null, { day: 'b', times: 1 })).toBe(false);
  });

  it('o mês em semanas a começar à segunda', () => {
    const grid = monthGrid(entries, '2026-12-18', '2026-12-18');
    // 1 de dezembro de 2026 é terça: um espaço antes.
    expect(grid[0].date).toBe(0);
    expect(grid[1]).toEqual({ day: '2026-12-01', date: 1, times: 0, future: false });
    expect(grid.find((c) => c.date === 10)?.times).toBe(3);
    expect(grid.find((c) => c.date === 19)?.future).toBe(true);
    expect(grid.filter((c) => c.date).length).toBe(31);
  });

  it('mudar de mês sem saltar para o seguinte', () => {
    expect(shiftMonth('2026-03-31', -1)).toBe('2026-02-28');
    expect(shiftMonth('2026-12-18', 1)).toBe('2027-01-18');
  });
});
