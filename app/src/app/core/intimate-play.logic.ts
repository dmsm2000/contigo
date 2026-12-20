// Os jogos do Quarto (Verdade ou Consequência, Dados): o estado do jogo e como muda. Puro, para se testar e para ser o
// mesmo num telemóvel só e na sala à distância (lá, este estado é o que se guarda e os dois veem).
import { fits, IntimateGame, IntimateLevel, IntimatePrompt } from './intimate.logic';

export type PlayGame = 'truthdare' | 'dice';
export type CardKind = 'truth' | 'dare';
export type DiceMode = 'touch' | 'position';
/** O nível escolhido, ou 'auto': começa suave e vai aquecendo sozinho. */
export type Heat = IntimateLevel | 'auto';
export const HEATS: readonly Heat[] = ['auto', 1, 2, 3];
export const PLAY_GAMES: readonly PlayGame[] = ['truthdare', 'dice'];
/** Os tempos possíveis nos dados, em segundos. */
export const DICE_SECONDS: Record<DiceMode, readonly number[]> = { touch: [30, 45, 60, 90, 120], position: [60, 120, 180, 300] };
/** No "aquecer": a partir de quantas jogadas se passa a picante e a ousado. */
const WARM = [6, 14];
/** Quantas cartas recentes não se repetem. */
const RECENT = 60;

export interface PlayState {
  v: 2;
  game: PlayGame;
  heat: Heat;
  /** Jogadas feitas (para o "aquecer"). */
  played: number;
  /** Os dois (ids), pela ordem em que jogam. */
  players: string[];
  /** De quem é a vez (índice em players). */
  turn: number;
  /** Num telemóvel só (os dois juntos) ou à distância. */
  together: boolean;
  /** A carta na mesa; se passou, o preço (id de um castigo, ou '' para o de sempre). */
  card: { id: string; kind: CardKind; penalty: string | null } | null;
  diceMode: DiceMode;
  /** Os dados lançados: n sobe a cada lançamento (para os dois telemóveis rolarem juntos). who: quem faz a quem. */
  dice: { n: number; who: number | null; action: string | null; place: string | null; position: string | null; seconds: number } | null;
  /** O temporizador: quando acaba (ms) e de quantos segundos era. Em pausa guarda-se o que falta. */
  timer: { endsAt: number; seconds: number; left: number | null } | null;
  paused: boolean;
  used: string[];
  /** Sobe a cada mudança (na sala, para se saber que há novidade). */
  seq: number;
}

type Rnd = () => number;
const pick = <T>(items: readonly T[], rnd: Rnd): T => items[Math.min(items.length - 1, Math.floor(rnd() * items.length))];

export function newGame(game: PlayGame, players: readonly string[], together: boolean, heat: Heat = 'auto', first = 0): PlayState {
  return {
    v: 2,
    game,
    heat,
    played: 0,
    players: [...players],
    turn: players.length ? first % players.length : 0,
    together,
    card: null,
    diceMode: 'touch',
    dice: null,
    timer: null,
    paused: false,
    used: [],
    seq: 0,
  };
}

function bump(state: PlayState, changes: Partial<PlayState>): PlayState {
  return { ...state, ...changes, seq: state.seq + 1 };
}

/** O nível em que se está agora. */
export function levelOf(state: Pick<PlayState, 'heat' | 'played'>): IntimateLevel {
  if (state.heat !== 'auto') return state.heat;
  return state.played < WARM[0] ? 1 : state.played < WARM[1] ? 2 : 3;
}

export function setHeat(state: PlayState, heat: Heat): PlayState {
  return state.heat === heat ? state : bump(state, { heat });
}

/**
 * O que pode sair de um tipo: primeiro o do nível em que se está (se não houver, até lá), e só o que serve para quem está
 * junto (ou à distância). As cartas escritas por um dos dois só saem ao outro.
 */
export function poolOf(prompts: readonly IntimatePrompt[], game: IntimateGame, level: IntimateLevel, player: string | null = null, together = true): IntimatePrompt[] {
  const all = prompts.filter((p) => p.game === game && p.level <= level && fits(p, together) && (!p.author || p.author !== player));
  const exact = all.filter((p) => p.level === level);
  return exact.length ? exact : all;
}

/** Os dados sobem um nível de cada vez, mas misturam: num nível alto, também sai o mais suave. */
export function dicePool(prompts: readonly IntimatePrompt[], game: IntimateGame, level: IntimateLevel, together = true): IntimatePrompt[] {
  return prompts.filter((p) => p.game === game && p.level <= level && fits(p, together));
}

function freshPick(pool: readonly IntimatePrompt[], used: readonly string[], rnd: Rnd): { prompt: IntimatePrompt; used: string[] } {
  const fresh = pool.filter((p) => !used.includes(p.id));
  const prompt = pick(fresh.length ? fresh : pool, rnd);
  const kept = fresh.length ? used : used.filter((id) => !pool.some((p) => p.id === id));
  return { prompt, used: [...kept, prompt.id].slice(-RECENT) };
}

export function currentPlayer(state: PlayState): string | null {
  return state.players[state.turn] ?? null;
}

/** Tira uma carta (verdade ou consequência) que não tenha saído há pouco; se já saíram todas, recomeça. */
export function drawCard(state: PlayState, kind: CardKind, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  const pool = poolOf(prompts, kind, levelOf(state), currentPlayer(state), state.together);
  if (!pool.length) return state;
  const { prompt, used } = freshPick(pool, state.used, rnd);
  return bump(state, { card: { id: prompt.id, kind, penalty: null }, timer: null, paused: false, used });
}

/** Passar a carta tem um preço: sai um castigo (ou o de sempre, se não houver nenhum). */
export function passCard(state: PlayState, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  if (!state.card || state.card.penalty !== null) return state;
  const pool = dicePool(prompts, 'penalty', levelOf(state), state.together);
  const penalty = pool.length ? pick(pool, rnd).id : '';
  return bump(state, { card: { ...state.card, penalty }, timer: null });
}

export function setDiceMode(state: PlayState, mode: DiceMode): PlayState {
  return state.diceMode === mode ? state : bump(state, { diceMode: mode, dice: null, timer: null });
}

/** Lança os dados: nas carícias, ação, zona e tempo; nas posições, posição e tempo. Juntos, também quem faz a quem. */
export function rollDice(state: PlayState, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  const level = levelOf(state);
  const n = (state.dice?.n ?? 0) + 1;
  const seconds = pick(DICE_SECONDS[state.diceMode], rnd);
  if (state.diceMode === 'touch') {
    const actions = dicePool(prompts, 'dice_action', level, state.together);
    const places = dicePool(prompts, 'dice_place', level, state.together);
    if (!actions.length || !places.length) return state;
    const who = state.together && state.players.length > 1 ? (rnd() < 0.5 ? 0 : 1) : null;
    return bump(state, { dice: { n, who, action: pick(actions, rnd).id, place: pick(places, rnd).id, position: null, seconds }, timer: null, paused: false });
  }
  const positions = dicePool(prompts, 'dice_position', level, state.together);
  if (!positions.length) return state;
  const { prompt, used } = freshPick(positions, state.used, rnd);
  return bump(state, { dice: { n, who: null, action: null, place: null, position: prompt.id, seconds }, timer: null, paused: false, used });
}

/** Feito: passa a vez e conta uma jogada (os dados ficam, para se ver o que saiu até ao próximo lançamento). */
export function next(state: PlayState): PlayState {
  const turn = state.players.length < 2 ? state.turn : (state.turn + 1) % state.players.length;
  return bump(state, { turn, played: state.played + 1, card: null, timer: null, paused: false });
}

export function startTimer(state: PlayState, seconds: number, now: number): PlayState {
  return bump(state, { timer: { endsAt: now + seconds * 1000, seconds, left: null }, paused: false });
}

/** A pausa para tudo, também o temporizador. */
export function pause(state: PlayState, now: number): PlayState {
  if (state.paused) return state;
  const timer = state.timer && state.timer.left === null ? { ...state.timer, left: Math.max(0, state.timer.endsAt - now) } : state.timer;
  return bump(state, { paused: true, timer });
}

export function resume(state: PlayState, now: number): PlayState {
  if (!state.paused) return state;
  const timer = state.timer && state.timer.left !== null ? { ...state.timer, endsAt: now + state.timer.left, left: null } : state.timer;
  return bump(state, { paused: false, timer });
}

/** Segundos que faltam no temporizador (0 quando acabou; null sem temporizador). */
export function secondsLeft(state: PlayState, now: number): number | null {
  if (!state.timer) return null;
  const ms = state.timer.left ?? state.timer.endsAt - now;
  return Math.max(0, Math.ceil(ms / 1000));
}

const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** O estado que veio da sala, se for um jogo válido (senão, null). */
export function parsePlay(value: unknown): PlayState | null {
  const s = value as Partial<PlayState> | null;
  if (!s || s.v !== 2 || !PLAY_GAMES.includes(s.game as PlayGame) || !Array.isArray(s.players) || typeof s.seq !== 'number') return null;
  const heat = HEATS.includes(s.heat as Heat) ? (s.heat as Heat) : 'auto';
  const card = s.card && typeof s.card.id === 'string' && (s.card.kind === 'truth' || s.card.kind === 'dare') ? { id: s.card.id, kind: s.card.kind, penalty: str(s.card.penalty) } : null;
  const d = s.dice;
  const dice =
    d && typeof d.n === 'number' && typeof d.seconds === 'number'
      ? { n: d.n, who: d.who === 0 || d.who === 1 ? d.who : null, action: str(d.action), place: str(d.place), position: str(d.position), seconds: d.seconds }
      : null;
  const t = s.timer;
  const timer = t && typeof t.endsAt === 'number' && typeof t.seconds === 'number' ? { endsAt: t.endsAt, seconds: t.seconds, left: typeof t.left === 'number' ? t.left : null } : null;
  return {
    v: 2,
    game: s.game as PlayGame,
    heat,
    played: Number(s.played) || 0,
    players: s.players.filter((p): p is string => typeof p === 'string'),
    turn: Number(s.turn) || 0,
    together: !!s.together,
    card,
    diceMode: s.diceMode === 'position' ? 'position' : 'touch',
    dice,
    timer,
    paused: !!s.paused,
    used: Array.isArray(s.used) ? s.used.filter((id): id is string => typeof id === 'string') : [],
    seq: s.seq,
  };
}

/** Alguém está na sala se entrou há menos de 3 horas (o que ficou esquecido não conta). */
export function inRoom(present: Record<string, string> | null | undefined, person: string | null, now: number): boolean {
  const at = person ? present?.[person] : undefined;
  return !!at && now - Date.parse(at) < 3 * 3_600_000;
}
