import { describe, expect, it } from 'vitest';
import { applyDelta, beatsRecord, logStats } from './intimate-log.logic';

const entries = [
  { day: '2026-11-30', times: 3 },
  { day: '2026-12-02', times: 1 },
  { day: '2026-12-10', times: 3 },
  { day: '2026-12-18', times: 2 },
];

describe('contador do Quarto', () => {
  it('as vezes do dia e o recorde (no empate, o primeiro)', () => {
    expect(logStats(entries, '2026-12-18')).toEqual({ day: 2, record: { day: '2026-11-30', times: 3 } });
    expect(logStats(entries, '2026-12-19').day).toBe(0);
    expect(logStats([], '2026-12-18')).toEqual({ day: 0, record: null });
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
});
