import { describe, expect, it } from 'vitest';
import { IntimatePrompt, toPrompt } from './intimate.logic';
import { drawCard, inRoom, newGame, next, parsePlay, pause, resume, rollDice, secondsLeft, spin, startTimer } from './intimate-play.logic';

const p = (id: string, game: string, level: 1 | 2 | 3): IntimatePrompt => toPrompt({ id, game, level, position: 0, text_pt: id, text_es: null, text_en: null });
const prompts = [
  p('t1', 'truth', 1), p('t2', 'truth', 1), p('t3', 'truth', 3),
  p('d1', 'dare', 1), p('d2', 'dare', 2),
  p('a1', 'dice_action', 1), p('a2', 'dice_action', 3),
  p('s1', 'dice_place', 1), p('s2', 'dice_place', 2),
  p('y1', 'ynm', 1),
];
const seq = (...values: number[]) => { let i = 0; return () => values[i++ % values.length]; };

describe('jogos do Quarto', () => {
  it('as cartas: só do tipo e até ao nível, sem repetir até acabarem', () => {
    let s = newGame('cards', 1, ['eu', 'ela']);
    s = drawCard(s, 'truth', prompts, seq(0));
    expect(s.card).toEqual({ id: 't1', kind: 'truth' });
    s = drawCard(s, 'truth', prompts, seq(0));
    expect(s.card?.id).toBe('t2');
    s = drawCard(s, 'truth', prompts, seq(0.99));
    expect(['t1', 't2']).toContain(s.card?.id);
    expect(s.seq).toBe(3);
    expect(drawCard(newGame('cards', 1, ['eu']), 'dare', [], seq(0)).card).toBeNull();
  });

  it('feito passa a vez, e limpa a carta', () => {
    let s = drawCard(newGame('cards', 1, ['eu', 'ela']), 'dare', prompts, seq(0));
    s = next(s);
    expect([s.turn, s.card]).toEqual([1, null]);
    expect(next(s).turn).toBe(0);
  });

  it('os dados: ação e sítio até ao nível, e um dos tempos', () => {
    const s = rollDice(newGame('dice', 2, ['eu', 'ela']), prompts, seq(0.99, 0.99, 0));
    expect(s.dice).toEqual({ action: 'a1', place: 's2', seconds: 30 });
  });

  it('a roleta calha a um dos dois e dá-lhe uma carta; cada giro tem número', () => {
    let s = spin(newGame('roulette', 1, ['eu', 'ela']), prompts, seq(0.7, 0.2, 0));
    expect([s.turn, s.spin, s.card?.kind]).toEqual([1, { n: 1, to: 1 }, 'truth']);
    s = spin(next(s), prompts, seq(0.1, 0.9, 0));
    expect([s.turn, s.spin?.n, s.card?.kind]).toEqual([0, 2, 'dare']);
  });

  it('o temporizador para na pausa e continua com o que faltava', () => {
    let s = startTimer(newGame('dice', 1, ['eu']), 60, 1_000);
    expect(secondsLeft(s, 31_000)).toBe(30);
    s = pause(s, 31_000);
    expect(secondsLeft(s, 99_000)).toBe(30);
    s = resume(s, 100_000);
    expect(secondsLeft(s, 110_000)).toBe(20);
    expect(secondsLeft(s, 500_000)).toBe(0);
  });

  it('o que vem da sala: só um jogo válido', () => {
    const s = drawCard(newGame('cards', 2, ['eu', 'ela']), 'truth', prompts, seq(0));
    expect(parsePlay(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(parsePlay({})).toBeNull();
    expect(parsePlay({ v: 1, game: 'xadrez', players: [], seq: 0 })).toBeNull();
  });

  it('quem está na sala (há menos de 3 horas)', () => {
    const now = Date.parse('2026-12-18T22:00:00Z');
    expect(inRoom({ ela: '2026-12-18T21:00:00Z' }, 'ela', now)).toBe(true);
    expect(inRoom({ ela: '2026-12-18T10:00:00Z' }, 'ela', now)).toBe(false);
    expect(inRoom({}, 'ela', now)).toBe(false);
  });
});
