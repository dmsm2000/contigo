// Lógica pura dos momentos (fotos que duram 24 horas): sem Angular nem rede, para se testar facilmente.

export const MAX_MOMENT_CAPTION = 80;
/** Quanto vive um momento (o servidor também o garante). */
export const MOMENT_LIFETIME_MS = 24 * 3600 * 1000;

export interface MomentRow {
  id: string;
  created_by: string;
  path: string;
  thumb_path: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  created_at: string;
  expires_at: string;
}

export interface Moment {
  id: string;
  createdBy: string;
  path: string;
  thumbPath: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface MomentViewRow {
  moment_id: string;
  viewer: string;
  viewed_at: string;
  loved_at: string | null;
}

export interface MomentView {
  momentId: string;
  viewer: string;
  viewedAt: string;
  lovedAt: string | null;
}

export function toMoment(row: MomentRow): Moment {
  return {
    id: row.id,
    createdBy: row.created_by,
    path: row.path,
    thumbPath: row.thumb_path,
    width: row.width,
    height: row.height,
    caption: row.caption,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export function toMomentView(row: MomentViewRow): MomentView {
  return { momentId: row.moment_id, viewer: row.viewer, viewedAt: row.viewed_at, lovedAt: row.loved_at };
}

/** Onde ficam as fotos no bucket: na pasta de quem as partilha ("<pessoa>/<momento>.jpg" e a miniatura "_t"). */
export function momentPaths(userId: string, momentId: string): { path: string; thumbPath: string } {
  return { path: `${userId}/${momentId}.jpg`, thumbPath: `${userId}/${momentId}_t.jpg` };
}

/** Os momentos ainda vivos de uma pessoa (ou de todos), do mais antigo para o mais recente (a ordem em que se veem). */
export function activeMoments(moments: readonly Moment[], now: number, author?: string | null): Moment[] {
  return moments
    .filter((m) => Date.parse(m.expiresAt) > now && (author === undefined || m.createdBy === author))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function viewOf(views: readonly MomentView[], momentId: string, viewer: string | null): MomentView | null {
  return views.find((v) => v.momentId === momentId && v.viewer === viewer) ?? null;
}

/** Os momentos do outro que ainda não vi. */
export function unseenMoments(moments: readonly Moment[], views: readonly MomentView[], me: string | null, now: number): Moment[] {
  if (!me) return [];
  return activeMoments(moments, now).filter((m) => m.createdBy !== me && !viewOf(views, m.id, me));
}

/** Por onde se começa a ver os momentos de alguém: no primeiro que ainda não vi; se já vi todos, no primeiro. */
export function firstUnseenIndex(list: readonly Moment[], views: readonly MomentView[], me: string | null): number {
  const index = list.findIndex((m) => m.createdBy !== me && !viewOf(views, m.id, me));
  return index < 0 ? 0 : index;
}

/** Quanto falta para desaparecer, em horas e minutos (nunca negativo). */
export function timeLeft(expiresAt: string, now: number): { h: number; m: number } {
  const minutes = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 60_000));
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

/** O momento que desaparece primeiro (para dizer "o último desaparece às…" é o que acaba mais tarde). */
export function lastExpiry(moments: readonly Moment[]): string | null {
  return moments.reduce<string | null>((latest, m) => (latest === null || m.expiresAt > latest ? m.expiresAt : latest), null);
}

/** Tira espaços a mais da legenda. Vazia fica sem legenda; comprida demais devolve 'tooLong'. */
export function cleanCaption(input: string): string | null | 'tooLong' {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_MOMENT_CAPTION ? 'tooLong' : text;
}
