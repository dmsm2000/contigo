// Lógica pura dos momentos (fotos que duram 24 horas): sem Angular nem rede, para se testar facilmente.

export const MAX_MOMENT_CAPTION = 80;
/** Quanto vive um momento (o servidor também o garante). */
export const MOMENT_LIFETIME_MS = 24 * 3600 * 1000;
/** O vídeo mais comprido que se pode partilhar (com meio segundo de folga: o iPhone grava "30 s" com uns ms a mais). */
export const MAX_VIDEO_MS = 30_500;
/** O maior ficheiro de vídeo (o limite do armazenamento). */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type MomentKind = 'photo' | 'video';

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
  kind?: MomentKind;
  duration_ms?: number | null;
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
  kind: MomentKind;
  /** Num vídeo, quanto dura. */
  durationMs: number | null;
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
    kind: row.kind ?? 'photo',
    durationMs: row.duration_ms ?? null,
  };
}

export function toMomentView(row: MomentViewRow): MomentView {
  return { momentId: row.moment_id, viewer: row.viewer, viewedAt: row.viewed_at, lovedAt: row.loved_at };
}

/**
 * Onde ficam os ficheiros no bucket: na pasta de quem partilha. Uma foto é "<pessoa>/<momento>.jpg"; um vídeo guarda a
 * extensão do original ("<momento>.mov"). A miniatura (de um vídeo, a primeira imagem) é sempre "<momento>_t.jpg".
 */
export function momentPaths(userId: string, momentId: string, extension = 'jpg'): { path: string; thumbPath: string } {
  return { path: `${userId}/${momentId}.${extension}`, thumbPath: `${userId}/${momentId}_t.jpg` };
}

/** A extensão do vídeo a guardar, pelo tipo do ficheiro (o iPhone grava .mov). */
export function videoExtension(type: string, name = ''): string {
  if (/quicktime/i.test(type) || /\.mov$/i.test(name)) return 'mov';
  if (/webm/i.test(type) || /\.webm$/i.test(name)) return 'webm';
  return 'mp4';
}

export function isVideoFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);
}

export type VideoCheck = 'ok' | 'videoTooLong' | 'videoTooBig';

/** Um vídeo pode partilhar-se? Até 30 segundos e até 50 MB. */
export function checkVideo(sizeBytes: number, durationMs: number): VideoCheck {
  if (durationMs > MAX_VIDEO_MS) return 'videoTooLong';
  if (sizeBytes > MAX_VIDEO_BYTES) return 'videoTooBig';
  return 'ok';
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

/** Quanto falta para desaparecer, em horas e minutos (nunca negativo). */
export function timeLeft(expiresAt: string, now: number): { h: number; m: number } {
  const minutes = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 60_000));
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

/** Tira espaços a mais da legenda. Vazia fica sem legenda; comprida demais devolve 'tooLong'. */
export function cleanCaption(input: string): string | null | 'tooLong' {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_MOMENT_CAPTION ? 'tooLong' : text;
}

/** O tipo a gravar com o vídeo: sai da extensão, porque o do telemóvel às vezes vem vazio ou é um que o armazenamento recusa. */
export function videoType(extension: string): string {
  return extension === 'mov' ? 'video/quicktime' : extension === 'webm' ? 'video/webm' : 'video/mp4';
}

/** Pela ordem da barra: primeiro os que ainda não vi, depois os vistos; em cada grupo, do mais antigo para o mais recente. */
export function unseenFirst(list: readonly Moment[], views: readonly MomentView[], me: string | null): Moment[] {
  const seen = (moment: Moment) => viewOf(views, moment.id, me) !== null;
  return [...list.filter((moment) => !seen(moment)), ...list.filter(seen)];
}

/** Está cá agora: a app diz que está aberta de minuto a minuto, por isso dois minutos sem notícias é porque saiu. */
export const ONLINE_MS = 2 * 60_000;

export function isOnline(lastSeenAt: string | null, now: number): boolean {
  return lastSeenAt !== null && now - Date.parse(lastSeenAt) < ONLINE_MS;
}

/** Há quanto tempo, em curto, para caber debaixo de um círculo: 0 min é "agora". */
export function shortAgo(iso: string, now: number): { unit: 'now' | 'min' | 'hour' | 'day'; n: number } {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return { unit: 'now', n: 0 };
  if (minutes < 60) return { unit: 'min', n: minutes };
  if (minutes < 24 * 60) return { unit: 'hour', n: Math.floor(minutes / 60) };
  return { unit: 'day', n: Math.floor(minutes / (24 * 60)) };
}

export const MAX_REPLY = 300;
/** As respostas de um toque. */
export const QUICK_REPLIES: readonly string[] = ['😂', '😍', '🥹', '🔥', '😮', '😘'];

export interface MomentReplyRow {
  id: string;
  moment_id: string;
  author: string;
  body: string;
  created_at: string;
}

export interface MomentReply {
  id: string;
  momentId: string;
  author: string;
  body: string;
  createdAt: string;
}

export function toMomentReply(row: MomentReplyRow): MomentReply {
  return { id: row.id, momentId: row.moment_id, author: row.author, body: row.body, createdAt: row.created_at };
}

export function repliesOf(replies: readonly MomentReply[], momentId: string): MomentReply[] {
  return replies.filter((r) => r.momentId === momentId).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

/** Quantas respostas do outro chegaram a este momento depois da última que li. */
export function unreadReplies(replies: readonly MomentReply[], momentId: string, me: string | null, readAt: string | undefined): number {
  return replies.filter((r) => r.momentId === momentId && r.author !== me && (!readAt || Date.parse(r.createdAt) > Date.parse(readAt))).length;
}

export function cleanReply(input: string): string | null {
  return input.replace(/\s+/g, ' ').trim().slice(0, MAX_REPLY) || null;
}
