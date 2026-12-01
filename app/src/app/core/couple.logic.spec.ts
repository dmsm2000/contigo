import { describe, expect, it } from 'vitest';
import { datingDay, datingSince } from './couple.logic';

describe('datingDay', () => {
  it('o dia da data é o dia 1 e depois conta-se um por dia', () => {
    expect(datingDay('2026-12-05', '2026-12-05')).toBe(1);
    expect(datingDay('2026-12-05', '2026-12-06')).toBe(2);
    expect(datingDay('2026-12-05', '2027-01-04')).toBe(31);
  });

  it('atravessa meses e anos bissextos sem se perder', () => {
    expect(datingDay('2028-02-28', '2028-03-01')).toBe(3);
    expect(datingDay('2026-12-31', '2027-01-01')).toBe(2);
  });

  it('antes da data, sem data ou com uma data inválida, não há dia', () => {
    expect(datingDay('2026-12-05', '2026-12-04')).toBeNull();
    expect(datingDay(null, '2026-12-05')).toBeNull();
    expect(datingDay('', '2026-12-05')).toBeNull();
    expect(datingDay('2026-02-30', '2026-12-05')).toBeNull();
    expect(datingDay('05/12/2026', '2026-12-05')).toBeNull();
  });
});

describe('datingSince', () => {
  it('lê a data das definições e ignora o que não é uma data', () => {
    expect(datingSince([{ key: 'x', value: '1' }, { key: 'dating_since', value: '2026-12-05' }])).toBe('2026-12-05');
    expect(datingSince([{ key: 'dating_since', value: 'amanhã' }])).toBeNull();
    expect(datingSince([])).toBeNull();
  });
});
