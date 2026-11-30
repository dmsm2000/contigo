import { describe, expect, it } from 'vitest';
import { guidePassword } from './guide-password.logic';

describe('guidePassword', () => {
  it('escreve a palavra duas vezes', () => {
    expect(guidePassword('abc')).toBe('abcabc');
  });

  it('perdoa espaços e maiúsculas', () => {
    expect(guidePassword('  AbC ')).toBe('abcabc');
  });

  it('o que não é a palavra continua a não ser: escrever a palavra já completa dá uma palavra-passe diferente', () => {
    expect(guidePassword('abcabc')).not.toBe(guidePassword('abc'));
  });
});
