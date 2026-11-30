// Lógica pura do puzzle do guia: o que o ecrã faz com o estado que vem do servidor. Sem Angular nem rede.

export type GuideKind = 'photo' | 'text' | 'choice' | 'safe' | 'order' | 'hold' | 'word' | 'tap' | 'celebrate';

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
  /** tap: o aspeto do ecrã. */
  style?: 'plain' | 'dim' | 'glow';
  /** tap com `glow`: a palavra que brilha (e se toca). */
  word?: string;
  /** celebrate: o título grande. */
  headline?: string;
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
