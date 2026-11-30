import { describe, expect, it } from 'vitest';
import { blurFor, holdFraction, letterSlots, moveItem, progressOf, revealedCount } from './guide.logic';

describe('letterSlots', () => {
  it('as letras acesas e o resto por acender', () => {
    expect(letterSlots(['S', 'E'], 6)).toEqual(['S', 'E', null, null, null, null]);
    expect(letterSlots([], 3)).toEqual([null, null, null]);
  });
  it('nunca perde uma letra, mesmo que os espaços sejam menos', () => {
    expect(letterSlots(['S', 'E', 'M'], 2)).toEqual(['S', 'E', 'M']);
  });
});

describe('blurFor', () => {
  it('forte ao início, menos a cada erro e nítida no fim', () => {
    expect(blurFor(0)).toBeGreaterThan(blurFor(1));
    expect(blurFor(1)).toBeGreaterThan(blurFor(2));
    expect(blurFor(10)).toBe(0);
    expect(blurFor(-3)).toBe(blurFor(0));
  });
});

describe('moveItem', () => {
  it('troca de sítio sem mexer na lista original', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(list).toEqual(['a', 'b', 'c']);
  });
  it('fora dos limites não muda nada', () => {
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], -1, 1)).toEqual(['a', 'b']);
  });
});

describe('dedo mantido', () => {
  it('a fração vai de 0 a 1 e não passa disso', () => {
    expect(holdFraction(0, 8)).toBe(0);
    expect(holdFraction(4000, 8)).toBe(0.5);
    expect(holdFraction(99999, 8)).toBe(1);
  });
  it('as palavras aparecem à medida que se mantém', () => {
    expect(revealedCount(10, 0)).toBe(0);
    expect(revealedCount(10, 0.5)).toBe(5);
    expect(revealedCount(10, 1)).toBe(10);
    expect(revealedCount(3, 0.1)).toBe(1);
  });
});

describe('progressOf', () => {
  it('vai de 0 no primeiro passo a 1 no último', () => {
    expect(progressOf(1, 11)).toBe(0);
    expect(progressOf(6, 11)).toBe(0.5);
    expect(progressOf(11, 11)).toBe(1);
  });
  it('aguenta puzzles vazios ou passos fora do intervalo', () => {
    expect(progressOf(1, 0)).toBe(0);
    expect(progressOf(99, 11)).toBe(1);
  });
});
