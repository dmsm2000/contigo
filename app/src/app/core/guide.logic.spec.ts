import { describe, expect, it } from 'vitest';
import { blurFor, cheerKey, earnedLetter, holdFraction, layerOf, letterPages, letterSlots, moveItem, progressOf, revealedCount, shuffleLetters, spotifyTrackId } from './guide.logic';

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

describe('camadas e letras', () => {
  it('a camada de agora conta as letras já acesas; a palavra é a última', () => {
    expect(layerOf({ kind: 'text', letters: [], slots: 6 })).toEqual({ n: 1, total: 6 });
    expect(layerOf({ kind: 'hold', letters: ['S', 'E', 'M', 'P', 'R'], slots: 6 })).toEqual({ n: 6, total: 6 });
    expect(layerOf({ kind: 'word', letters: ['S', 'E', 'M', 'P', 'R', 'E'], slots: 6 })).toBe('last');
    expect(layerOf({ kind: 'tap', letters: [], slots: 6 })).toBeNull();
    expect(layerOf({ kind: 'text', letters: [], slots: 0 })).toBeNull();
  });

  it('sabe que letra se acendeu', () => {
    expect(earnedLetter({ letters: ['S'] }, { letters: ['S', 'E'] })).toBe('E');
    expect(earnedLetter({ letters: ['S'] }, { letters: ['S'] })).toBeNull();
    expect(earnedLetter(null, { letters: ['S'] })).toBeNull();
  });

  it('uma frase por letra e uma para a última', () => {
    expect(cheerKey({ letters: ['S'], slots: 6 })).toBe('guide.cheer.1');
    expect(cheerKey({ letters: ['S', 'E', 'M', 'P', 'R'], slots: 6 })).toBe('guide.cheer.5');
    expect(cheerKey({ letters: ['S', 'E', 'M', 'P', 'R', 'E'], slots: 6 })).toBe('guide.cheer.last');
  });

  it('baralha as letras sempre da mesma maneira, sem as deixar pela ordem certa', () => {
    const word = ['S', 'E', 'M', 'P', 'R', 'E'];
    const once = shuffleLetters(word);
    expect(shuffleLetters(word)).toEqual(once);
    expect(once.map((tile) => tile.ch).join('')).not.toBe('SEMPRE');
    expect(once.map((tile) => tile.ch).sort()).toEqual([...word].sort());
    expect(new Set(once.map((tile) => tile.id)).size).toBe(6);
    expect(shuffleLetters(['A', 'B']).map((tile) => tile.ch).join('')).toBe('BA');
  });
});

describe('spotifyTrackId', () => {
  it('lê o código do endereço, com ou sem parâmetros', () => {
    expect(spotifyTrackId('https://open.spotify.com/track/13dUMz3cEokiudAEj8FQkC?si=78b47a8e57bb4276')).toBe('13dUMz3cEokiudAEj8FQkC');
    expect(spotifyTrackId('https://open.spotify.com/intl-pt/track/13dUMz3cEokiudAEj8FQkC')).toBe('13dUMz3cEokiudAEj8FQkC');
    expect(spotifyTrackId('https://open.spotify.com/embed/track/13dUMz3cEokiudAEj8FQkC')).toBe('13dUMz3cEokiudAEj8FQkC');
  });
  it('aceita o código sozinho', () => {
    expect(spotifyTrackId(' 13dUMz3cEokiudAEj8FQkC ')).toBe('13dUMz3cEokiudAEj8FQkC');
  });
  it('recusa o que não é uma música (para nunca pôr um endereço qualquer numa moldura)', () => {
    expect(spotifyTrackId('https://evil.example/track/13dUMz3cEokiudAEj8FQkC')).toBeNull();
    expect(spotifyTrackId('https://open.spotify.com/album/13dUMz3cEokiudAEj8FQkC')).toBeNull();
    expect(spotifyTrackId('javascript:alert(1)')).toBeNull();
    expect(spotifyTrackId('')).toBeNull();
    expect(spotifyTrackId(undefined)).toBeNull();
  });
});

describe('letterPages', () => {
  it('junta parágrafos curtos na mesma página e passa à seguinte quando não cabem', () => {
    const a = 'a'.repeat(200);
    const b = 'b'.repeat(200);
    const c = 'c'.repeat(200);
    expect(letterPages([a, b, c])).toEqual([[a, b], [c]]);
  });
  it('nunca parte um parágrafo: um maior que a página fica sozinho', () => {
    const big = 'x'.repeat(900);
    expect(letterPages(['olá', big, 'adeus'])).toEqual([['olá'], [big], ['adeus']]);
  });
  it('"---" força uma página nova e os vazios saem', () => {
    expect(letterPages(['um', '', '  ', '---', 'dois'])).toEqual([['um'], ['dois']]);
    expect(letterPages(['---', 'um', '---', '---'])).toEqual([['um']]);
  });
  it('sem carta, sem páginas', () => {
    expect(letterPages(undefined)).toEqual([]);
    expect(letterPages([])).toEqual([]);
  });
});
