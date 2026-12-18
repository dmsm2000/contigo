import { describe, expect, it } from 'vitest';
import { answeredCount, IntimatePrompt, nextRound, pushDigit, secondTurn, toMatches, toProgress, toPrompt, upToLevel } from './intimate.logic';

const p = (id: string, level: 1 | 2 | 3, position: number): IntimatePrompt =>
  toPrompt({ id, game: 'ynm', level, position, text_pt: `pt ${id}`, text_es: id === 'a' ? null : `es ${id}`, text_en: null });

const prompts = [p('c', 2, 3), p('a', 1, 1), p('b', 1, 2), p('d', 3, 4)];

describe('modo Quarto', () => {
  it('o texto cai para o português quando falta a tradução', () => {
    expect(prompts[1].text).toEqual({ pt: 'pt a', es: 'pt a', en: 'pt a' });
    expect(prompts[0].text.es).toBe('es c');
  });

  it('até ao nível, primeiro as suaves', () => {
    expect(upToLevel(prompts, 2).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('a próxima ronda: só as que ainda não respondi, primeiro as que o outro já respondeu', () => {
    const progress = toProgress([
      { prompt_id: 'a', person: 'eu' },
      { prompt_id: 'c', person: 'ela' },
    ]);
    expect(nextRound(prompts, progress, 'eu', 'ela', 3, 10).map((x) => x.id)).toEqual(['c', 'b', 'd']);
    expect(nextRound(prompts, progress, 'eu', 'ela', 1, 10).map((x) => x.id)).toEqual(['b']);
    expect(nextRound(prompts, progress, 'eu', null, 3, 2).map((x) => x.id)).toEqual(['b', 'c']);
    expect(answeredCount(prompts, progress, 'eu', 2)).toEqual({ done: 1, total: 3 });
  });

  it('na vez do segundo, só o que ele ainda não respondeu da ronda', () => {
    const progress = toProgress([{ prompt_id: 'b', person: 'ela' }]);
    expect(secondTurn(prompts.slice(1, 3), progress, 'ela').map((x) => x.id)).toEqual(['a']);
  });

  it('as coincidências: primeiro os sim dos dois, até ao nível', () => {
    const rows = [
      { prompt_id: 'c', together: 'maybe' },
      { prompt_id: 'b', together: 'yes' },
      { prompt_id: 'd', together: 'yes' },
      { prompt_id: 'x', together: 'yes' },
    ];
    expect(toMatches(prompts, rows).map((m) => [m.prompt.id, m.together])).toEqual([['b', 'yes'], ['d', 'yes'], ['c', 'maybe']]);
    expect(toMatches(prompts, rows, 2).map((m) => m.prompt.id)).toEqual(['b', 'c']);
  });

  it('o PIN: só algarismos, até quatro', () => {
    expect(pushDigit('12', '3')).toBe('123');
    expect(pushDigit('1234', '5')).toBe('1234');
    expect(pushDigit('1', 'x')).toBe('1');
  });
});
