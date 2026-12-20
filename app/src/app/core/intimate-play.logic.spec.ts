import { describe, expect, it } from 'vitest';
import { IntimatePrompt } from './intimate.logic';
import { drawCard, levelOf, newGame, next, parsePlay, passCard, pause, poolOf, resume, rollDice, secondsLeft, setDiceMode, setHeat, startTimer } from './intimate-play.logic';

const p = (id: string, game: IntimatePrompt['game'], level: 1 | 2 | 3, author: string | null = null): IntimatePrompt => ({
  id,
  game,
  level,
  position: 0,
  text: { pt: id, es: id, en: id },
  note: null,
  seconds: null,
  author,
  mode: 'both',
});

const prompts = [
  p('t1', 'truth', 1),
  p('t2', 'truth', 2),
  p('d1', 'dare', 1),
  p('d2', 'dare', 1, 'eu'),
  p('a1', 'dice_action', 1),
  p('a3', 'dice_action', 3),
  p('z1', 'dice_place', 1),
  p('pos1', 'dice_position', 1),
  p('pos2', 'dice_position', 2),
  p('pen1', 'penalty', 1),
];
const first = () => 0;

describe('Verdade ou Consequência', () => {
  it('aquece sozinho com as jogadas, ou fica no nível escolhido', () => {
    expect(levelOf({ heat: 'auto', played: 0 })).toBe(1);
    expect(levelOf({ heat: 'auto', played: 6 })).toBe(2);
    expect(levelOf({ heat: 'auto', played: 20 })).toBe(3);
    expect(levelOf({ heat: 2, played: 0 })).toBe(2);
  });

  it('tira do nível em que se está; se não houver, de baixo', () => {
    expect(poolOf(prompts, 'truth', 2).map((x) => x.id)).toEqual(['t2']);
    expect(poolOf(prompts, 'dare', 3).map((x) => x.id)).toEqual(['d1', 'd2']);
  });

  it('uma carta escrita por mim só sai ao outro', () => {
    expect(poolOf(prompts, 'dare', 1, 'eu').map((x) => x.id)).toEqual(['d1']);
    expect(poolOf(prompts, 'dare', 1, 'ela').map((x) => x.id)).toEqual(['d1', 'd2']);
  });

  it('não repete enquanto houver outras', () => {
    let s = newGame('truthdare', ['eu', 'ela'], true, 1);
    s = drawCard(s, 'truth', [...prompts, p('t1b', 'truth', 1)], first);
    const a = s.card!.id;
    s = drawCard(s, 'truth', [...prompts, p('t1b', 'truth', 1)], first);
    expect(s.card!.id).not.toBe(a);
  });

  it('passar tem um preço; feito passa a vez e conta a jogada', () => {
    let s = drawCard(newGame('truthdare', ['eu', 'ela'], true), 'dare', prompts, first);
    s = passCard(s, prompts, first);
    expect(s.card!.penalty).toBe('pen1');
    expect(passCard(s, prompts, first)).toBe(s);
    s = next(s);
    expect([s.turn, s.played, s.card]).toEqual([1, 1, null]);
    expect(passCard(drawCard(newGame('truthdare', ['eu'], true), 'truth', prompts, first), [], first).card!.penalty).toBe('');
  });

  it('mudar o nível', () => {
    const s = newGame('truthdare', ['eu', 'ela'], true);
    expect(setHeat(s, 3).heat).toBe(3);
    expect(setHeat(s, 'auto')).toBe(s);
  });
});

describe('juntos ou à distância', () => {
  it('à distância só sai o que dá para fazer em videochamada', () => {
    const mixed = [{ ...p('x1', 'dare', 1), mode: 'together' as const }, { ...p('x2', 'dare', 1), mode: 'far' as const }];
    expect(poolOf(mixed, 'dare', 1, null, false).map((x) => x.id)).toEqual(['x2']);
    expect(poolOf(mixed, 'dare', 1, null, true).map((x) => x.id)).toEqual(['x1']);
  });
});

describe('Dados', () => {
  it('carícias: ação, zona, tempo e, juntos, quem faz a quem', () => {
    const s = rollDice(newGame('dice', ['eu', 'ela'], true, 1), prompts, first);
    expect(s.dice).toEqual({ n: 1, who: 0, action: 'a1', place: 'z1', position: null, seconds: 30 });
    const far = rollDice(newGame('dice', ['eu', 'ela'], false, 1), prompts, first);
    expect(far.dice!.who).toBeNull();
    expect(rollDice(far, prompts, first).dice!.n).toBe(2);
  });

  it('num nível alto também sai o mais suave', () => {
    const s = rollDice(newGame('dice', ['eu', 'ela'], true, 3), prompts, () => 0.99);
    expect(s.dice!.action).toBe('a3');
    expect(rollDice(newGame('dice', ['eu', 'ela'], true, 3), prompts, first).dice!.action).toBe('a1');
  });

  it('posições: posição e tempo (mais longo); mudar de modo limpa os dados', () => {
    let s = setDiceMode(newGame('dice', ['eu', 'ela'], true, 2), 'position');
    s = rollDice(s, prompts, first);
    expect(s.dice).toMatchObject({ position: 'pos1', action: null, seconds: 60 });
    expect(setDiceMode(s, 'touch').dice).toBeNull();
  });

  it('sem faces, não lança', () => {
    const s = newGame('dice', ['eu'], true);
    expect(rollDice(s, [], first)).toBe(s);
  });
});

describe('o tempo e a sala', () => {
  it('temporizador com pausa', () => {
    let s = startTimer(newGame('dice', ['eu'], true), 60, 0);
    expect(secondsLeft(s, 10_000)).toBe(50);
    s = pause(s, 10_000);
    expect(secondsLeft(s, 99_000)).toBe(50);
    s = resume(s, 100_000);
    expect(secondsLeft(s, 110_000)).toBe(40);
  });

  it('lê o que vem da sala; um jogo antigo não conta', () => {
    const s = rollDice(newGame('dice', ['eu', 'ela'], true), prompts, first);
    expect(parsePlay(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(parsePlay({ v: 1, game: 'roulette', players: [], seq: 1 })).toBeNull();
    expect(parsePlay(null)).toBeNull();
  });
});
