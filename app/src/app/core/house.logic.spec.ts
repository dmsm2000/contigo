import { describe, expect, it } from 'vitest';
import { checkHouseMove, HouseMove, houseByPerson, houseProgress, houseTotal, newestMovesFirst, parseGoal, toHouseMove } from './house.logic';

const move = (id: string, amount: number, userId: string | null = 'a', madeOn = '2026-12-01'): HouseMove => ({ id, amount, madeOn, note: null, userId, createdAt: madeOn });

describe('coqueiro', () => {
  it('converte uma linha da base de dados', () => {
    expect(toHouseMove({ id: 'x', amount: '-20.50', made_on: '2026-12-01', note: null, created_by: 'u', created_at: 'y' })).toMatchObject({ amount: -20.5, madeOn: '2026-12-01', userId: 'u' });
  });

  it('soma o que se pôs e tira o que se tirou, no total e por pessoa', () => {
    const moves = [move('1', 100.1), move('2', 50.2, 'b'), move('3', -30)];
    expect(houseTotal(moves)).toBe(120.3);
    expect(houseByPerson(moves)).toEqual(new Map([['a', 70.1], ['b', 50.2]]));
  });

  it('o progresso: um coco por cada 10%, e 100% só quando se chega lá', () => {
    expect(houseProgress(250, 1000)).toEqual({ share: 0.25, percent: 25, missing: 750, reached: false, coconuts: 2 });
    expect(houseProgress(300, 1000)).toMatchObject({ percent: 30, coconuts: 3 });
    expect(houseProgress(999.99, 1000)).toMatchObject({ percent: 99, missing: 0.01, reached: false, coconuts: 9 });
    expect(houseProgress(1200, 1000)).toMatchObject({ share: 1, percent: 100, missing: 0, reached: true, coconuts: 10 });
  });

  it('sem objetivo não há percentagem', () => {
    expect(houseProgress(250, null)).toEqual({ share: null, percent: null, missing: null, reached: false, coconuts: 0 });
  });

  it('valida o valor, o dia e não deixa tirar mais do que lá está', () => {
    const today = '2026-12-27';
    expect(checkHouseMove('in', '12,5', today, today, 0)).toEqual({ ok: true, amount: 12.5 });
    expect(checkHouseMove('out', '50', today, today, 50)).toEqual({ ok: true, amount: -50 });
    expect(checkHouseMove('out', '50,01', today, today, 50)).toEqual({ ok: false, error: 'balance' });
    expect(checkHouseMove('in', '10', today, today, -50)).toEqual({ ok: false, error: 'balance' });
    expect(checkHouseMove('in', '0', today, today, 0)).toEqual({ ok: false, error: 'amount' });
    expect(checkHouseMove('in', '10', '2026-12-28', today, 0)).toEqual({ ok: false, error: 'date' });
  });

  it('lê o objetivo com milhares, e vazio tira-o', () => {
    expect(parseGoal('30000')).toBe(30000);
    expect(parseGoal('30.000')).toBe(30000);
    expect(parseGoal('1.250.000 €')).toBe(1250000);
    expect(parseGoal('30 000,50')).toBe(30000.5);
    expect(parseGoal('30.000,50')).toBe(30000.5);
    expect(parseGoal('1500,5')).toBe(1500.5);
    expect(parseGoal('  ')).toBeNull();
    for (const bad of ['abc', '0', '-5', '9999999999']) expect(parseGoal(bad)).toBe('invalid');
  });

  it('ordena do mais recente para o mais antigo', () => {
    expect(newestMovesFirst([move('1', 1, 'a', '2026-10-01'), move('2', 1, 'a', '2026-11-01')]).map((m) => m.id)).toEqual(['2', '1']);
  });
});
