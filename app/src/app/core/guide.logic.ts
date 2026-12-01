// Lógica pura do puzzle do guia: o que o ecrã faz com o estado que vem do servidor. Sem Angular nem rede.

export type GuideKind = 'photo' | 'text' | 'choice' | 'safe' | 'order' | 'hold' | 'word' | 'tap' | 'song' | 'celebrate';

/** O que o passo precisa de mostrar (nunca a resposta). */
export interface GuidePayload {
  /** photo: o ficheiro no bucket "guide". */
  image?: string;
  /** choice: as opções, pela ordem em que aparecem. */
  options?: string[];
  /** safe: quantos dígitos. */
  digits?: number;
  /** order: os cartões, na ordem em que aparecem (não é a ordem certa). */
  cards?: { id: string; text: string }[];
  /** hold: o texto que aparece enquanto o dedo está pousado; celebrate: a mensagem final. */
  message?: string;
  /** hold: quantos segundos é preciso manter o dedo. */
  seconds?: number;
  /** tap: o texto do botão. */
  button?: string;
  /** tap: sem botão (um ecrã de espera: só avança pelo salto secreto). */
  wait?: boolean;
  /** tap: o aspeto do ecrã. */
  style?: 'plain' | 'dim' | 'glow';
  /** tap com `glow`: a palavra que brilha (e se toca). */
  word?: string;
  /** celebrate: sem explosão nem girassol, só o texto. */
  calm?: boolean;
  /** celebrate: o título grande. */
  headline?: string;
  /** celebrate: um contador ("Dia 01") que sobe de 0 até `to`. */
  counter?: { label: string; to: number };
  /** text/photo/word: o teclado do telemóvel (`numeric` para números). Por defeito, texto. */
  keyboard?: 'text' | 'numeric' | 'decimal';
  /** text: `counter` troca o campo por um girassol que ganha pétalas com + e −. word: `tiles` monta a palavra com as letras acesas. */
  input?: 'counter' | 'tiles';
  /** song: a música (o endereço do Spotify, ou só o código dela). */
  spotify?: string;
  /** word: o que aparece quando acerta (por exemplo, "Contigo sempre"). */
  reveal?: string;
  /** tap: uma carta comprida, em parágrafos. Divide-se em páginas e ela toca para passar à seguinte. */
  letter?: string[];
  /** tap: um código QR que abre este endereço (por exemplo, uma playlist), desenhado depois das frases. */
  qr?: string;
  /** tap: frases que aparecem uma a uma antes do botão (uma introdução). */
  lines?: string[];
  /** tap com `dim`: o desenho do ecrã (`lap` no passo normal: o desenho de "vem cá", ela sentada no colo dele) (`orb`, a luz que respira; `waves`, ondas de quem está a falar). */
  visual?: 'orb' | 'waves' | 'lap';
}

export interface GuideState {
  step: number;
  /** Nulo se o passo de agora ainda não tem conteúdo. */
  kind: GuideKind | null;
  title: string;
  prompt: string;
  payload: GuidePayload;
  /** A pista que já se pode ver (depende dos erros). */
  hint: string | null;
  fails: number;
  /** As letras já acesas, pela ordem em que se resolveram. */
  letters: string[];
  /** Quantas letras tem a palavra no total. */
  slots: number;
  /** Quantos passos tem o puzzle (o último é o fim). */
  total: number;
  /** Só na resposta a uma resposta: estava certa? */
  correct?: boolean;
  /** Só na resposta a um salto: o código estava certo? */
  skipped?: boolean;
}

/** A fila de letras: as acesas e, por acender, `null`. */
export function letterSlots(letters: readonly string[], slots: number): (string | null)[] {
  return Array.from({ length: Math.max(slots, letters.length) }, (_, index) => letters[index] ?? null);
}

/** O desfoque da foto: forte ao início e a diminuir a cada erro, até ficar nítida. */
export function blurFor(fails: number): number {
  return Math.max(0, 28 - Math.max(0, fails) * 9);
}

/** Troca um item de sítio na lista (devolve uma lista nova); fora dos limites, devolve a mesma. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Quanto do dedo mantido já passou (0 a 1). */
export function holdFraction(elapsedMs: number, seconds: number): number {
  return Math.min(1, Math.max(0, elapsedMs / Math.max(1, seconds * 1000)));
}

/** As palavras do texto que já podem aparecer, conforme o dedo se mantém. */
export function revealedCount(wordCount: number, fraction: number): number {
  return Math.min(wordCount, Math.ceil(wordCount * Math.min(1, Math.max(0, fraction))));
}

/** Quanto do puzzle já foi (0 a 1): do primeiro passo até ao último (o fim). */
export function progressOf(step: number, total: number): number {
  return total <= 1 ? 0 : Math.min(1, Math.max(0, (step - 1) / (total - 1)));
}

/** Os passos que pedem alguma coisa (e por isso descascam uma camada). */
export const ANSWER_KINDS: readonly GuideKind[] = ['photo', 'text', 'choice', 'safe', 'order', 'hold', 'word'];

/** "Camada 2 de 6" no passo de agora, "last" na palavra final, ou nulo onde não faz sentido. */
export function layerOf(state: Pick<GuideState, 'kind' | 'letters' | 'slots'>): { n: number; total: number } | 'last' | null {
  if (!state.kind || !ANSWER_KINDS.includes(state.kind) || state.slots <= 0) return null;
  const n = state.letters.length + 1;
  return n <= state.slots ? { n, total: state.slots } : 'last';
}

/** A letra que se acendeu ao passar de um estado para o seguinte (nula se nenhuma). */
export function earnedLetter(before: Pick<GuideState, 'letters'> | null, after: Pick<GuideState, 'letters'>): string | null {
  if (!before || after.letters.length <= before.letters.length) return null;
  return after.letters[after.letters.length - 1];
}

/** A frase de ânimo depois de uma letra: uma por letra, e uma especial para a última. */
export function cheerKey(after: Pick<GuideState, 'letters' | 'slots'>): string {
  const n = after.letters.length;
  return n >= after.slots ? 'guide.cheer.last' : `guide.cheer.${Math.min(Math.max(n, 1), 5)}`;
}

/** As letras baralhadas (sempre da mesma maneira), para montar a palavra; nunca ficam pela ordem certa. */
export function shuffleLetters(letters: readonly string[], seed = 7): { id: number; ch: string }[] {
  const tiles = letters.map((ch, id) => ({ id, ch }));
  let state = Math.max(1, seed);
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  if (tiles.length > 1 && tiles.every((tile, index) => tile.ch === letters[index])) tiles.push(tiles.shift()!);
  return tiles;
}

/** O código de uma música do Spotify, a partir do endereço ou do próprio código (22 letras e números); nulo se não for. */
export function spotifyTrackId(input: string | undefined | null): string | null {
  const text = (input ?? '').trim();
  const fromUrl = /open\.spotify\.com\/(?:intl-[a-z]+\/)?(?:embed\/)?track\/([A-Za-z0-9]{22})(?:[/?#]|$)/.exec(text);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9]{22}$/.test(text) ? text : null;
}

/** Quantos caracteres cabem, mais ou menos, numa página da carta (no ecrã de um telemóvel, com letra grande). */
export const LETTER_PAGE_CHARS = 420;

/**
 * Divide a carta em páginas: junta parágrafos até passar o limite, sem nunca partir um parágrafo a meio (um parágrafo
 * maior que o limite fica numa página sozinho). Uma linha só com "---" força uma página nova. Parágrafos vazios saem.
 */
export function letterPages(paragraphs: readonly string[] | null | undefined, max = LETTER_PAGE_CHARS): string[][] {
  const pages: string[][] = [];
  let page: string[] = [];
  let size = 0;
  for (const raw of paragraphs ?? []) {
    const text = raw.trim();
    if (text === '---') {
      if (page.length) pages.push(page);
      page = [];
      size = 0;
      continue;
    }
    if (!text) continue;
    if (page.length && size + text.length > max) {
      pages.push(page);
      page = [];
      size = 0;
    }
    page.push(text);
    size += text.length;
  }
  if (page.length) pages.push(page);
  return pages;
}
