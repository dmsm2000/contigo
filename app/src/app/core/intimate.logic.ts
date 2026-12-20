// O modo Quarto: lógica pura (sem Angular nem rede), para se testar facilmente.

export type IntimateLevel = 1 | 2 | 3;
export const INTIMATE_LEVELS: readonly IntimateLevel[] = [1, 2, 3];

export const PIN_LENGTH = 4;

/** truth/dare: as cartas · dice_*: as faces dos dados · penalty: o preço de passar uma carta. */
export type IntimateGame = 'truth' | 'dare' | 'dice_action' | 'dice_place' | 'dice_position' | 'penalty';
const GAMES: readonly IntimateGame[] = ['truth', 'dare', 'dice_action', 'dice_place', 'dice_position', 'penalty'];

export interface IntimatePromptRow {
  id: string;
  game?: string;
  level: number;
  position: number;
  text_pt: string;
  text_es: string | null;
  text_en: string | null;
  note_pt?: string | null;
  note_es?: string | null;
  note_en?: string | null;
  seconds?: number | null;
  author?: string | null;
  mode?: string | null;
}

type Texts = Record<'pt' | 'es' | 'en', string>;
/** Onde uma carta faz sentido: os dois juntos, à distância (em videochamada), ou nos dois casos. */
export type PromptMode = 'both' | 'together' | 'far';

export interface IntimatePrompt {
  id: string;
  game: IntimateGame;
  level: IntimateLevel;
  position: number;
  text: Texts;
  /** Uma explicação curta (nas posições). */
  note: Texts | null;
  /** Um desafio com tempo, em segundos. */
  seconds: number | null;
  /** Quem a escreveu (as cartas vossas); null nas que vêm do SQL. */
  author: string | null;
  mode: PromptMode;
}

/** Uma linha da base de dados, ou null se for de um jogo que já não existe. */
export function toPrompt(row: IntimatePromptRow): IntimatePrompt | null {
  if (!GAMES.includes(row.game as IntimateGame)) return null;
  const level = Math.min(3, Math.max(1, Math.round(row.level))) as IntimateLevel;
  const note = row.note_pt ? { pt: row.note_pt, es: row.note_es || row.note_pt, en: row.note_en || row.note_pt } : null;
  return {
    id: row.id,
    game: row.game as IntimateGame,
    level,
    position: row.position,
    text: { pt: row.text_pt, es: row.text_es || row.text_pt, en: row.text_en || row.text_pt },
    note,
    seconds: row.seconds && row.seconds > 0 ? row.seconds : null,
    author: row.author ?? null,
    mode: row.mode === 'together' || row.mode === 'far' ? row.mode : 'both',
  };
}

export function toPrompts(rows: readonly IntimatePromptRow[]): IntimatePrompt[] {
  return rows.map(toPrompt).filter((p): p is IntimatePrompt => !!p);
}

/** Serve para quem está junto (ou à distância)? */
export function fits(prompt: Pick<IntimatePrompt, 'mode'>, together: boolean): boolean {
  return prompt.mode === 'both' || prompt.mode === (together ? 'together' : 'far');
}

/** Junta um algarismo ao PIN a ser escrito (até ao tamanho). */
export function pushDigit(pin: string, digit: string): string {
  return /^[0-9]$/.test(digit) && pin.length < PIN_LENGTH ? pin + digit : pin;
}

/** Quanto tempo a app pode ir para segundo plano sem voltar a pedir o PIN (o ecrã a apagar a meio de um jogo). */
export const LOCK_GRACE_MS = 3 * 60_000;

export function shouldLock(hiddenAt: number | null, now: number): boolean {
  return hiddenAt !== null && now - hiddenAt > LOCK_GRACE_MS;
}
