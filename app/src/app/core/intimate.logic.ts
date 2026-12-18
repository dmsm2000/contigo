// O modo Quarto: lógica pura (sem Angular nem rede), para se testar facilmente.

export type IntimateLevel = 1 | 2 | 3;
export type YnmAnswer = 'yes' | 'maybe' | 'no';
export const INTIMATE_LEVELS: readonly IntimateLevel[] = [1, 2, 3];

export const PIN_LENGTH = 4;

/** ynm: Sim, Não, Talvez · truth/dare: cartas · dice_action/dice_place: as faces dos dados. */
export type IntimateGame = 'ynm' | 'truth' | 'dare' | 'dice_action' | 'dice_place';

export interface IntimatePromptRow {
  id: string;
  game?: string;
  level: number;
  position: number;
  text_pt: string;
  text_es: string | null;
  text_en: string | null;
}

export interface IntimatePrompt {
  id: string;
  game: IntimateGame;
  level: IntimateLevel;
  position: number;
  text: Record<'pt' | 'es' | 'en', string>;
}

export function toPrompt(row: IntimatePromptRow): IntimatePrompt {
  const level = Math.min(3, Math.max(1, Math.round(row.level))) as IntimateLevel;
  const game = (['truth', 'dare', 'dice_action', 'dice_place'].includes(row.game ?? '') ? row.game : 'ynm') as IntimateGame;
  return { id: row.id, game, level, position: row.position, text: { pt: row.text_pt, es: row.text_es || row.text_pt, en: row.text_en || row.text_pt } };
}

/** O que cada pessoa já respondeu (sem se saber o quê): pessoa → perguntas. */
export type Progress = ReadonlyMap<string, ReadonlySet<string>>;

export function toProgress(rows: readonly { prompt_id: string; person: string }[]): Progress {
  const map = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!map.has(row.person)) map.set(row.person, new Set());
    map.get(row.person)!.add(row.prompt_id);
  }
  return map;
}

/** As perguntas até um nível, pela ordem: primeiro as suaves. */
export function upToLevel(prompts: readonly IntimatePrompt[], max: IntimateLevel): IntimatePrompt[] {
  return prompts.filter((p) => p.level <= max).sort((a, b) => a.level - b.level || a.position - b.position);
}

/** Quantas já respondeu, de quantas (até ao nível). */
export function answeredCount(prompts: readonly IntimatePrompt[], progress: Progress, person: string, max: IntimateLevel): { done: number; total: number } {
  const shown = upToLevel(prompts, max);
  const mine = progress.get(person) ?? new Set();
  return { done: shown.filter((p) => mine.has(p.id)).length, total: shown.length };
}

/**
 * A próxima ronda de uma pessoa: as perguntas a que ainda não respondeu. Primeiro as que o outro já respondeu (para dar
 * logo coincidências), depois as outras; dentro de cada grupo, pela ordem.
 */
export function nextRound(
  prompts: readonly IntimatePrompt[],
  progress: Progress,
  person: string,
  other: string | null,
  max: IntimateLevel,
  size: number,
): IntimatePrompt[] {
  const mine = progress.get(person) ?? new Set();
  const theirs = other ? (progress.get(other) ?? new Set()) : new Set<string>();
  const open = upToLevel(prompts, max).filter((p) => !mine.has(p.id));
  return [...open.filter((p) => theirs.has(p.id)), ...open.filter((p) => !theirs.has(p.id))].slice(0, size);
}

/** Na ronda a dois no mesmo telemóvel: as perguntas da ronda a que o segundo ainda não respondeu. */
export function secondTurn(round: readonly IntimatePrompt[], progress: Progress, second: string): IntimatePrompt[] {
  const done = progress.get(second) ?? new Set();
  return round.filter((p) => !done.has(p.id));
}

export interface Match {
  prompt: IntimatePrompt;
  /** 'yes': os dois disseram que sim; 'maybe': pelo menos um disse talvez. */
  together: 'yes' | 'maybe';
}

/** As coincidências com o texto, até ao nível: primeiro os "sim" dos dois, depois os talvez; dentro, pela ordem. */
export function toMatches(prompts: readonly IntimatePrompt[], rows: readonly { prompt_id: string; together: string }[], max: IntimateLevel = 3): Match[] {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  return rows
    .map((row) => ({ prompt: byId.get(row.prompt_id), together: row.together === 'yes' ? ('yes' as const) : ('maybe' as const) }))
    .filter((m): m is Match => !!m.prompt && m.prompt.level <= max)
    .sort((a, b) => Number(a.together !== 'yes') - Number(b.together !== 'yes') || a.prompt.level - b.prompt.level || a.prompt.position - b.prompt.position);
}

/** Junta um algarismo ao PIN a ser escrito (até ao tamanho). */
export function pushDigit(pin: string, digit: string): string {
  return /^[0-9]$/.test(digit) && pin.length < PIN_LENGTH ? pin + digit : pin;
}
