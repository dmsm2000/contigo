// Lógica pura dos vales: sem Angular nem rede, para se testar facilmente.
import { Lang, LOCALES } from './trips.logic';

/** open: por usar · requested: quem o tem quer usá-lo · done: cumprido. */
export type VoucherStatus = 'open' | 'requested' | 'done';

export const MAX_VOUCHER_TITLE = 80;
export const MAX_VOUCHER_DETAILS = 300;
export const DEFAULT_VOUCHER_EMOJI = '🎟️';
/** Quantas vezes um vale pode valer, no máximo ("10 massagens"). */
export const MAX_VOUCHER_USES = 10;

export interface VoucherRow {
  id: string;
  created_by: string;
  for_user: string;
  title: string;
  details: string | null;
  emoji: string;
  status: VoucherStatus;
  valid_until: string | null;
  uses: number;
  used: number;
  requested_at: string | null;
  done_at: string | null;
  created_at: string;
}

export interface Voucher {
  id: string;
  createdBy: string;
  forUser: string;
  title: string;
  details: string | null;
  emoji: string;
  status: VoucherStatus;
  /** "2027-02-14": o último dia em que vale. Sem data, vale para sempre. */
  validUntil: string | null;
  /** Quantas vezes vale (1 para um vale normal). */
  uses: number;
  /** Quantas vezes já se usou. */
  used: number;
  requestedAt: string | null;
  doneAt: string | null;
  createdAt: string;
}

export function toVoucher(row: VoucherRow): Voucher {
  return {
    id: row.id,
    createdBy: row.created_by,
    forUser: row.for_user,
    title: row.title,
    details: row.details,
    emoji: row.emoji,
    status: row.status,
    validUntil: row.valid_until,
    uses: row.uses ?? 1,
    used: row.used ?? 0,
    requestedAt: row.requested_at,
    doneAt: row.done_at,
    createdAt: row.created_at,
  };
}

/** Os emojis que se podem escolher para o cartão. */
export const VOUCHER_EMOJIS: readonly string[] = ['🎟️', '💆', '🥐', '🍝', '🎬', '🤗', '✨', '🕊️', '🍰', '💋', '🌻', '🎁', '☕', '🛁', '💃', '🧺'];

/** Tira espaços a mais. Devolve 'empty' se não sobrar nada e 'tooLong' se passar do limite. */
export function cleanVoucherText(input: string, max: number): string | 'empty' | 'tooLong' {
  const text = input
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return 'empty';
  return text.length > max ? 'tooLong' : text;
}

/** Já passou o último dia da validade (o próprio dia ainda conta). */
export function isExpired(voucher: Pick<Voucher, 'validUntil'>, todayIso: string): boolean {
  return !!voucher.validUntil && voucher.validUntil < todayIso;
}

/** Faltam poucos dias (até 7) para deixar de valer. */
export function expiresSoon(voucher: Pick<Voucher, 'validUntil'>, todayIso: string): boolean {
  if (!voucher.validUntil || isExpired(voucher, todayIso)) return false;
  return daysBetween(todayIso, voucher.validUntil) <= 7;
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

export type VoucherTab = 'mine' | 'given';

/**
 * Os vales de uma aba que ainda estão por cumprir: "mine" são os que me deram, "given" os que eu dei. Os pedidos vêm
 * primeiro (é o que pede atenção), depois os que acabam mais cedo, e por fim os mais recentes.
 */
export function activeVouchers(vouchers: readonly Voucher[], me: string | null, tab: VoucherTab): Voucher[] {
  return vouchers
    .filter((v) => v.status !== 'done' && (tab === 'mine' ? v.forUser === me : v.createdBy === me))
    .sort(
      (a, b) =>
        Number(b.status === 'requested') - Number(a.status === 'requested') ||
        (a.validUntil ?? '9999-12-31').localeCompare(b.validUntil ?? '9999-12-31') ||
        b.createdAt.localeCompare(a.createdAt),
    );
}

/** O histórico: os cumpridos (dos dois), do mais recente para o mais antigo. */
export function doneVouchers(vouchers: readonly Voucher[]): Voucher[] {
  return vouchers
    .filter((v) => v.status === 'done')
    .sort((a, b) => (b.doneAt ?? b.createdAt).localeCompare(a.doneAt ?? a.createdAt));
}

/** Quantos estão à espera de mim: os que me pediram para cumprir. */
export function pendingForMe(vouchers: readonly Voucher[], me: string | null): number {
  return vouchers.filter((v) => v.status === 'requested' && v.createdBy === me).length;
}

/** Quantos vales tenho para usar (os que me deram e ainda não foram cumpridos, sem os que já passaram de prazo). */
export function availableToMe(vouchers: readonly Voucher[], me: string | null, todayIso: string): number {
  return vouchers.filter((v) => v.forUser === me && v.status !== 'done' && !isExpired(v, todayIso)).length;
}

/**
 * "7 dez" (este ano) ou "14 fev 2027" (outro ano), na língua da app. Monta-se à mão: em pt-PT, pedir o dia e o mês
 * juntos ao Intl dá números ("7/12"), por isso o mês pede-se sozinho.
 */
export function formatVoucherDate(iso: string, lang: Lang, now: Date = new Date()): string {
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  const month = new Intl.DateTimeFormat(LOCALES[lang], { month: 'short' }).format(date).replace('.', '');
  const dayMonth = lang === 'en' ? `${date.getDate()} ${month}` : `${date.getDate()} ${month.toLowerCase()}`;
  return date.getFullYear() === now.getFullYear() ? dayMonth : `${dayMonth} ${date.getFullYear()}`;
}

/** Os vales que esta pessoa tem para usar (por cumprir e dentro do prazo), os pedidos primeiro e depois os mais recentes. */
export function heldBy(vouchers: readonly Voucher[], userId: string, todayIso: string): Voucher[] {
  return vouchers
    .filter((v) => v.forUser === userId && v.status !== 'done' && !isExpired(v, todayIso))
    .sort((a, b) => Number(b.status === 'requested') - Number(a.status === 'requested') || b.createdAt.localeCompare(a.createdAt));
}

/** Quantas vezes ainda se pode usar. */
export function usesLeft(voucher: Pick<Voucher, 'uses' | 'used'>): number {
  return Math.max(0, voucher.uses - voucher.used);
}

/**
 * O que acontece ao dar como cumprido (o mesmo que a base de dados faz): conta uma vez e, enquanto faltarem vezes, o
 * vale volta a estar por usar; na última, fica cumprido.
 */
export function afterDone(voucher: Voucher): Voucher {
  const used = Math.min(voucher.uses, voucher.used + 1);
  return used < voucher.uses
    ? { ...voucher, used, status: 'open', requestedAt: null }
    : { ...voucher, used, status: 'done', doneAt: new Date().toISOString() };
}
