// Os jogos do modo Quarto (cartas, dados, roleta): o estado do jogo e como muda. Puro, para se testar e para ser o mesmo
// num telemóvel só e na sala à distância (lá, este estado é o que se guarda e os dois veem).
import { IntimateLevel, IntimatePrompt } from './intimate.logic';

export type PlayGame = 'cards' | 'dice' | 'roulette';
export type CardKind = 'truth' | 'dare';
export const PLAY_GAMES: readonly PlayGame[] = ['cards', 'dice', 'roulette'];
/** Os tempos possíveis nos dados, em segundos. */
export const DICE_SECONDS: readonly number[] = [30, 60, 90, 120];
/** Quantas cartas recentes não se repetem. */
const RECENT = 40;

export interface PlayState {
  v: 1;
  game: PlayGame;
  level: IntimateLevel;
  /** Os dois (ids), pela ordem em que jogam. */
  players: string[];
  /** De quem é a vez (índice em players). */
  turn: number;
  card: { id: string; kind: CardKind } | null;
  dice: { action: string; place: string; seconds: number } | null;
  /** A roleta: cada giro tem um número (para os dois telemóveis girarem juntos) e para quem calhou. */
  spin: { n: number; to: number } | null;
  /** O temporizador: quando acaba (ms) e de quantos segundos era. Em pausa guarda-se o que falta. */
  timer: { endsAt: number; seconds: number; left: number | null } | null;
  paused: boolean;
  used: string[];
  /** Sobe a cada mudança (na sala, para se saber que há novidade). */
  seq: number;
}

type Rnd = () => number;
const pick = <T>(items: readonly T[], rnd: Rnd): T => items[Math.min(items.length - 1, Math.floor(rnd() * items.length))];

export function newGame(game: PlayGame, level: IntimateLevel, players: readonly string[], first = 0): PlayState {
  return { v: 1, game, level, players: [...players], turn: players.length ? first % players.length : 0, card: null, dice: null, spin: null, timer: null, paused: false, used: [], seq: 0 };
}

function bump(state: PlayState, changes: Partial<PlayState>): PlayState {
  return { ...state, ...changes, seq: state.seq + 1 };
}

/** O que há de um tipo até ao nível do jogo. */
export function poolOf(prompts: readonly IntimatePrompt[], game: IntimatePrompt['game'], level: IntimateLevel): IntimatePrompt[] {
  return prompts.filter((p) => p.game === game && p.level <= level);
}

/** Tira uma carta (verdade ou desafio) que não tenha saído há pouco; se já saíram todas, recomeça. */
export function drawCard(state: PlayState, kind: CardKind, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  const pool = poolOf(prompts, kind, state.level);
  if (!pool.length) return state;
  const fresh = pool.filter((p) => !state.used.includes(p.id));
  const card = pick(fresh.length ? fresh : pool, rnd);
  const used = [...(fresh.length ? state.used : state.used.filter((id) => !pool.some((p) => p.id === id))), card.id].slice(-RECENT);
  return bump(state, { card: { id: card.id, kind }, timer: null, paused: false, used });
}

/** Lança os dados: uma ação, um sítio e um tempo. */
export function rollDice(state: PlayState, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  const actions = poolOf(prompts, 'dice_action', state.level);
  const places = poolOf(prompts, 'dice_place', state.level);
  if (!actions.length || !places.length) return state;
  return bump(state, { dice: { action: pick(actions, rnd).id, place: pick(places, rnd).id, seconds: pick(DICE_SECONDS, rnd) }, timer: null, paused: false });
}

/** Gira a roleta: calha a um dos dois, e a essa pessoa sai uma verdade ou um desafio. */
export function spin(state: PlayState, prompts: readonly IntimatePrompt[], rnd: Rnd = Math.random): PlayState {
  const to = state.players.length > 1 ? (rnd() < 0.5 ? 0 : 1) : 0;
  const kind: CardKind = rnd() < 0.5 ? 'truth' : 'dare';
  const drawn = drawCard({ ...state, turn: to }, kind, prompts, rnd);
  return { ...drawn, turn: to, spin: { n: (state.spin?.n ?? 0) + 1, to }, seq: state.seq + 1 };
}

/** Feito: passa a vez (na roleta, quem joga a seguir é a roleta que decide). */
export function next(state: PlayState): PlayState {
  const turn = state.game === 'roulette' || state.players.length < 2 ? state.turn : (state.turn + 1) % state.players.length;
  return bump(state, { turn, card: null, dice: null, timer: null, paused: false });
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

/** O estado que veio da sala, se for um jogo válido (senão, null). */
export function parsePlay(value: unknown): PlayState | null {
  const s = value as Partial<PlayState> | null;
  if (!s || s.v !== 1 || !PLAY_GAMES.includes(s.game as PlayGame) || !Array.isArray(s.players) || typeof s.seq !== 'number') return null;
  return {
    v: 1,
    game: s.game as PlayGame,
    level: ([1, 2, 3].includes(Number(s.level)) ? Number(s.level) : 1) as IntimateLevel,
    players: s.players.filter((p): p is string => typeof p === 'string'),
    turn: Number(s.turn) || 0,
    card: s.card ?? null,
    dice: s.dice ?? null,
    spin: s.spin ?? null,
    timer: s.timer ?? null,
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
