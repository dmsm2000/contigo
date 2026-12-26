import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { compressImage } from './image-compress';
import {
  activeMoments,
  checkVideo,
  isVideoFile,
  Moment,
  momentPaths,
  MomentRow,
  MomentReply,
  MomentReplyRow,
  MomentView,
  MomentViewRow,
  toMoment,
  toMomentReply,
  toMomentView,
  unseenMoments,
  videoExtension,
  videoType,
  viewOf,
} from './moments.logic';
import { checkFile, MOMENT_PROFILE } from './photos.logic';
import { closeShownNotifications } from './shown-notifications';
import { putWithProgress } from './upload-progress';
import { readVideo } from './video-poster';
import { SupabaseService } from './supabase.service';

const BUCKET = 'moments';

/** Porque não deu para partilhar: os motivos das fotos, e os dos vídeos (comprido ou grande demais). */
export class MomentError extends Error {
  constructor(readonly reason: 'notImage' | 'tooBig' | 'unsupported' | 'upload' | 'videoTooLong' | 'videoTooBig') {
    super(reason);
    this.name = 'MomentError';
  }
}
/** Os links das fotos duram mais do que a vida de um momento não precisa: uma hora chega e renova-se ao recarregar. */
const URL_TTL_SECONDS = 60 * 60;
/** Renovam-se antes de acabarem: com a app aberta há muito tempo, a foto ou o vídeo deixavam de abrir. */
const URL_RENEW_MS = 45 * 60_000;
const READ_KEY = 'contigo.moments.repliesRead';

/**
 * Os momentos: fotos que um partilha com o outro e que desaparecem ao fim de 24 horas. Depois de partilhado, um momento
 * não se muda: só se apaga. Atualiza-se sozinho quando o outro partilha, vê ou dá um coração.
 */
@Injectable({ providedIn: 'root' })
export class MomentsService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;
  private repliesChannel: RealtimeChannel | null = null;

  private readonly all = signal<Moment[]>([]);
  readonly views = signal<MomentView[]>([]);
  readonly replies = signal<MomentReply[]>([]);
  /** Dá para responder? Não, enquanto a base de dados não tiver as respostas (momentos-respostas.sql por correr). */
  readonly canReply = signal(false);
  /** Até quando li as respostas de cada momento (fica neste telemóvel). */
  readonly repliesRead = signal<Readonly<Record<string, string>>>(readStored());
  readonly loaded = signal(false);
  private readonly urls = signal<ReadonlyMap<string, string>>(new Map());
  private readonly signedAt = new Map<string, number>();
  /** Agora (ms), de minuto a minuto: um momento que passa das 24 horas sai sozinho do ecrã. */
  private readonly now = signal(Date.now());

  readonly active = computed(() => activeMoments(this.all(), this.now()));
  readonly mine = computed(() => activeMoments(this.all(), this.now(), this.auth.userId()));
  readonly theirs = computed(() => this.active().filter((m) => m.createdBy !== this.auth.userId()));
  readonly unseen = computed(() => unseenMoments(this.all(), this.views(), this.auth.userId(), this.now()));

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      this.auth.reload();
      untracked(() => {
        if (userId) {
          void this.load();
          this.listen();
        } else {
          this.stopListening();
          this.all.set([]);
          this.views.set([]);
          this.replies.set([]);
          this.loaded.set(false);
        }
      });
    });
    setInterval(() => {
      this.now.set(Date.now());
      void this.sign(this.active().flatMap((m) => [m.thumbPath, m.path]));
    }, 60_000);
  }

  async load(): Promise<void> {
    if (this.auth.stale()) return;
    const [moments, views, replies] = await Promise.all([
      this.supabase.from('moments').select('*').order('created_at').returns<MomentRow[]>(),
      this.supabase.from('moment_views').select('*').returns<MomentViewRow[]>(),
      this.supabase.from('moment_replies').select('*').order('created_at').returns<MomentReplyRow[]>(),
    ]);
    if (moments.error || views.error) return;
    const list = (moments.data ?? []).map(toMoment);
    this.all.set(list);
    this.views.set((views.data ?? []).map(toMomentView));
    // Sem respostas (o SQL por correr), os momentos funcionam na mesma.
    this.canReply.set(!replies.error);
    this.replies.set((replies.data ?? []).map(toMomentReply));
    this.now.set(Date.now());
    this.loaded.set(true);
    await this.sign(list.flatMap((m) => [m.thumbPath, m.path]));
  }

  thumbUrl(moment: Moment): string | null {
    return this.urls().get(moment.thumbPath) ?? null;
  }

  fullUrl(moment: Moment): string | null {
    return this.urls().get(moment.path) ?? null;
  }

  /**
   * Partilha uma foto (comprimida, mas em muito melhor qualidade do que as das viagens) ou um vídeo (tal como foi gravado, até 30 s e 50 MB, com a
   * primeira imagem como capa). Se algo falhar a meio, não fica lixo no bucket.
   */
  async add(file: File, caption: string | null, onProgress: (share: number) => void = () => undefined): Promise<Moment> {
    const me = this.auth.userId();
    if (!me) throw new MomentError('upload');
    const id = crypto.randomUUID();
    const storage = this.supabase.storage.from(BUCKET);

    let row: Record<string, unknown>;
    let main: { path: string; body: Blob; type: string };
    let thumb: { path: string; body: Blob };

    if (isVideoFile(file)) {
      let info;
      try {
        info = await readVideo(file);
      } catch {
        throw new MomentError('unsupported');
      }
      const check = checkVideo(file.size, info.durationMs);
      if (check !== 'ok') throw new MomentError(check);
      const extension = videoExtension(file.type, file.name);
      const paths = momentPaths(me, id, extension);
      // O armazenamento lê o tipo do próprio ficheiro: tem de ir certo lá dentro.
      const type = videoType(extension);
      main = { path: paths.path, body: file.slice(0, file.size, type), type };
      thumb = { path: paths.thumbPath, body: info.poster };
      row = { id, path: paths.path, thumb_path: paths.thumbPath, width: info.width, height: info.height, caption, kind: 'video', duration_ms: info.durationMs };
    } else {
      const check = checkFile(file);
      if (check !== 'ok') throw new MomentError(check);
      let compressed;
      try {
        compressed = await compressImage(file, MOMENT_PROFILE);
      } catch {
        throw new MomentError('unsupported');
      }
      const paths = momentPaths(me, id);
      main = { path: paths.path, body: compressed.full, type: 'image/jpeg' };
      thumb = { path: paths.thumbPath, body: compressed.thumb };
      row = { id, path: paths.path, thumb_path: paths.thumbPath, width: compressed.width, height: compressed.height, caption };
    }

    await this.upload(main.path, main.body, onProgress);
    const small = await storage.upload(thumb.path, thumb.body, { contentType: 'image/jpeg', upsert: false });
    if (small.error) {
      await storage.remove([main.path]);
      throw new MomentError('upload');
    }

    const { data, error } = await this.supabase.from('moments').insert(row).select('*').single<MomentRow>();
    if (error || !data) {
      await storage.remove([main.path, thumb.path]);
      throw new MomentError('upload');
    }
    const moment = toMoment(data);
    this.all.update((list) => [...list.filter((m) => m.id !== moment.id), moment]);
    await this.sign([moment.thumbPath, moment.path]);
    return moment;
  }

  /** Envia o ficheiro grande, a dizer quanto já foi. Se a rede cair a meio, tenta mais uma vez. */
  private async upload(path: string, body: Blob, onProgress: (share: number) => void): Promise<void> {
    const storage = this.supabase.storage.from(BUCKET);
    for (let attempt = 1; ; attempt++) {
      const { data, error } = await storage.createSignedUploadUrl(path, { upsert: false });
      if (data && !error) {
        const answer = await putWithProgress(data.signedUrl, body, onProgress).catch(() => null);
        if (answer && answer.status < 300) return;
        // Chegou à primeira e só a resposta se perdeu: já lá está.
        if (answer && attempt > 1 && /duplicate|already exists/i.test(answer.body)) return;
        if (answer && (answer.status === 413 || /size|large|exceed/i.test(answer.body))) throw new MomentError('videoTooBig');
        if (answer && /mime/i.test(answer.body)) throw new MomentError('unsupported');
      } else if (attempt > 1 && /duplicate|already exists/i.test(error?.message ?? '')) return;
      if (attempt === 2) throw new MomentError('upload');
      onProgress(0);
    }
  }

  /** Responde a um momento (meu ou do outro): aparece logo aos dois e desaparece com ele. */
  async reply(moment: Moment, body: string): Promise<void> {
    const { data, error } = await this.supabase.from('moment_replies').insert({ moment_id: moment.id, body }).select('*').single<MomentReplyRow>();
    if (error || !data) throw error ?? new Error('Não foi possível responder.');
    const reply = toMomentReply(data);
    this.replies.update((list) => [...list.filter((r) => r.id !== reply.id), reply]);
  }

  /** Li a conversa deste momento até à última resposta. */
  markRepliesRead(momentId: string, thread: readonly MomentReply[]): void {
    const last = thread.at(-1)?.createdAt;
    if (!last || untracked(this.repliesRead)[momentId] === last) return;
    const alive = new Set(untracked(this.all).map((m) => m.id));
    this.repliesRead.update((read) => ({ ...Object.fromEntries(Object.entries(read).filter(([id]) => alive.has(id))), [momentId]: last }));
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(this.repliesRead()));
    } catch {
      // Sem armazenamento, só se perde o "já li" ao fechar a app.
    }
    void closeShownNotifications('moment_replied');
  }

  /** Apaga um momento meu: primeiro o registo (deixa de aparecer aos dois) e depois as fotos. */
  async remove(moment: Moment): Promise<void> {
    const before = this.all();
    this.all.update((list) => list.filter((m) => m.id !== moment.id));
    const { error } = await this.supabase.from('moments').delete().eq('id', moment.id);
    if (error) {
      this.all.set(before);
      throw error;
    }
    await this.supabase.storage.from(BUCKET).remove([moment.path, moment.thumbPath]);
  }

  /** Vi um momento do outro (só uma vez; os meus não se marcam). */
  async markViewed(moment: Moment): Promise<void> {
    const me = this.auth.userId();
    if (!me || moment.createdBy === me || viewOf(this.views(), moment.id, me)) return;
    const view: MomentView = { momentId: moment.id, viewer: me, viewedAt: new Date().toISOString(), lovedAt: null };
    this.views.update((list) => [...list, view]);
    // Já não há nada por ver: o aviso que ficou no ecrã do telemóvel sai também.
    if (!this.unseen().length) void closeShownNotifications('moment_added');
    await this.supabase.from('moment_views').upsert({ moment_id: moment.id, viewer: me }, { onConflict: 'moment_id,viewer', ignoreDuplicates: true });
  }

  /** Um coração num momento do outro (chega-lhe como aviso). Só um por momento. */
  async love(moment: Moment): Promise<void> {
    const me = this.auth.userId();
    if (!me || moment.createdBy === me || viewOf(this.views(), moment.id, me)?.lovedAt) return;
    const lovedAt = new Date().toISOString();
    const before = this.views();
    const existing = viewOf(before, moment.id, me);
    this.views.set(
      existing
        ? before.map((v) => (v === existing ? { ...v, lovedAt } : v))
        : [...before, { momentId: moment.id, viewer: me, viewedAt: lovedAt, lovedAt }],
    );
    const { error } = await this.supabase
      .from('moment_views')
      .upsert({ moment_id: moment.id, viewer: me, loved_at: lovedAt }, { onConflict: 'moment_id,viewer' });
    if (error) this.views.set(before);
  }

  private async sign(paths: string[]): Promise<void> {
    const now = Date.now();
    const wanted = paths.filter((p) => now - (this.signedAt.get(p) ?? 0) > URL_RENEW_MS);
    if (!wanted.length) return;
    const { data, error } = await this.supabase.storage.from(BUCKET).createSignedUrls(wanted, URL_TTL_SECONDS);
    if (error || !data) return;
    const next = new Map(this.urls());
    for (const item of data) {
      if (!item.path || !item.signedUrl) continue;
      next.set(item.path, item.signedUrl);
      this.signedAt.set(item.path, now);
    }
    this.urls.set(next);
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-moments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moments' }, () => void this.load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moment_views' }, () => void this.load())
      .subscribe();
    // À parte: enquanto a tabela das respostas não existir, não estraga o tempo real dos momentos.
    this.repliesChannel = this.supabase
      .channel('contigo-moment-replies')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moment_replies' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
    if (this.repliesChannel) void this.supabase.removeChannel(this.repliesChannel);
    this.repliesChannel = null;
  }
}

function readStored(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(READ_KEY) ?? '{}') as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}
