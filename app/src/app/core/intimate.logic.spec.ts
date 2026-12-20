import { describe, expect, it } from 'vitest';
import { fits, LOCK_GRACE_MS, pushDigit, shouldLock, toPrompt, toPrompts } from './intimate.logic';

const row = { id: 'a', game: 'dare', level: 2, position: 1, text_pt: 'Olá', text_es: null, text_en: 'Hi' };

describe('Quarto', () => {
  it('lê uma linha (o espanhol cai para o português)', () => {
    expect(toPrompt({ ...row, seconds: 60, author: 'u1', note_pt: 'Nota' })).toEqual({
      id: 'a',
      game: 'dare',
      level: 2,
      position: 1,
      text: { pt: 'Olá', es: 'Olá', en: 'Hi' },
      note: { pt: 'Nota', es: 'Nota', en: 'Nota' },
      seconds: 60,
      author: 'u1',
      mode: 'both',
    });
    expect(toPrompt({ ...row, mode: 'far' })!.mode).toBe('far');
  });

  it('ignora o que é de jogos que já não existem', () => {
    expect(toPrompt({ ...row, game: 'ynm' })).toBeNull();
    expect(toPrompts([row, { ...row, id: 'b', game: 'ynm' }]).map((p) => p.id)).toEqual(['a']);
  });

  it('juntos ou à distância', () => {
    expect(fits({ mode: 'both' }, false)).toBe(true);
    expect(fits({ mode: 'together' }, false)).toBe(false);
    expect(fits({ mode: 'far' }, false)).toBe(true);
    expect(fits({ mode: 'far' }, true)).toBe(false);
  });

  it('o PIN só leva algarismos, até 4', () => {
    expect(pushDigit('12', '3')).toBe('123');
    expect(pushDigit('1234', '5')).toBe('1234');
    expect(pushDigit('1', 'x')).toBe('1');
  });

  it('fecha só se esteve fora mais do que um bocado', () => {
    expect(shouldLock(null, 1000)).toBe(false);
    expect(shouldLock(0, LOCK_GRACE_MS - 1)).toBe(false);
    expect(shouldLock(0, LOCK_GRACE_MS + 1)).toBe(true);
  });
});
