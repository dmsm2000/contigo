// O Coqueiro: o mealheiro dos dois para a casa. É à parte do Coco (o dinheiro das viagens): nada passa de um para o outro.
// Lógica pura: sem Angular nem rede, para se testar facilmente.
import { parseAmount } from './expenses.logic';

export const HOUSE_NOTE_MAX = 120;
export const HOUSE_GOAL_MAX = 5_000_000;
/** Quantos cocos leva o coqueiro quando se chega ao objetivo (um por cada 10%). */
export const COCONUTS = 10;

export interface HouseMove {
  id: string;
  /** Em euros: positivo quando se põe, negativo quando se tira. */
  amount: number;
  madeOn: string;
  note: string | null;
  userId: string | null;
  createdAt: string;
}

export interface HouseMoveRow {
  id: string;
  amount: number | string;
  made_on: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export function toHouseMove(row: HouseMoveRow): HouseMove {
  return { id: row.id, amount: Number(row.amount), madeOn: row.made_on, note: row.note, userId: row.created_by, createdAt: row.created_at };
}

const cents = (value: number) => Math.round(value * 100) / 100;

export function newestMovesFirst(moves: readonly HouseMove[]): HouseMove[] {
  return [...moves].sort((a, b) => b.madeOn.localeCompare(a.madeOn) || b.createdAt.localeCompare(a.createdAt));
}

export function houseTotal(moves: readonly Pick<HouseMove, 'amount'>[]): number {
  return cents(moves.reduce((sum, move) => sum + move.amount, 0));
}

/** O que cada um tem lá: o que pôs, menos o que tirou. */
export function houseByPerson(moves: readonly HouseMove[]): Map<string | null, number> {
  const totals = new Map<string | null, number>();
  for (const move of moves) totals.set(move.userId, cents((totals.get(move.userId) ?? 0) + move.amount));
  return totals;
}

export interface HouseProgress {
  /** De 0 a 1; nulo sem objetivo. */
  share: number | null;
  /** Em percentagem, sempre arredondada para baixo: só diz 100 quando lá se chega mesmo. */
  percent: number | null;
  missing: number | null;
  reached: boolean;
  coconuts: number;
}

export function houseProgress(total: number, goal: number | null): HouseProgress {
  if (!goal) return { share: null, percent: null, missing: null, reached: false, coconuts: 0 };
  const share = Math.max(0, Math.min(1, total / goal));
  const reached = total >= goal;
  // O arredondamento evita que 0,3 (guardado como 0,2999…) dê 29%.
  const floor = (value: number) => Math.floor(value + 1e-9);
  return { share, percent: reached ? 100 : Math.min(99, floor(share * 100)), missing: cents(Math.max(0, goal - total)), reached, coconuts: floor(share * COCONUTS) };
}

export type HouseCheck = { ok: true; amount: number } | { ok: false; error: 'amount' | 'date' | 'balance' };

/** Valida o formulário. `available` é o que lá está sem contar com o movimento que se corrige: não se tira mais do que isso. */
export function checkHouseMove(kind: 'in' | 'out', amountText: string, madeOn: string, today: string, available: number): HouseCheck {
  const amount = parseAmount(amountText);
  if (amount === 'invalid') return { ok: false, error: 'amount' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(madeOn) || madeOn > today) return { ok: false, error: 'date' };
  const signed = kind === 'in' ? amount : -amount;
  if (cents(available + signed) < 0) return { ok: false, error: 'balance' };
  return { ok: true, amount: signed };
}

/** O objetivo: aceita milhares com ponto ou espaço ("30.000", "30 000,50"); vazio tira o objetivo. */
export function parseGoal(input: string): number | null | 'invalid' {
  let text = input.replace(/[€\s]/g, '');
  if (!text) return null;
  if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(text)) text = text.replace(/[.,](?=\d{3}(\D|$))/g, '');
  text = text.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return 'invalid';
  const value = cents(Number(text));
  return value > 0 && value <= HOUSE_GOAL_MAX ? value : 'invalid';
}
