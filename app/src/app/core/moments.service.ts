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
  MomentView,
  MomentViewRow,
  toMoment,
  toMomentView,
  unseenMoments,
  videoExtension,
  viewOf,
} from './moments.logic';
import { checkFile, MOMENT_PROFILE } from './photos.logic';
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

/**
 * Os momentos: fotos que um partilha com o outro e que desaparecem ao fim de 24 horas. Depois de partilhado, um momento
 * não se muda: só se apaga. Atualiza-se sozinho quando o outro partilha, vê ou dá um coração.
 */
@Injectable({ providedIn: 'root' })
export class MomentsService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;

  private readonly all = signal<Moment[]>([]);
  readonly views = signal<MomentView[]>([]);
  readonly loaded = signal(false);
  private readonly urls = signal<ReadonlyMap<string, string>>(new Map());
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
          this.loaded.set(false);
        }
      });
    });
    setInterval(() => this.now.set(Date.now()), 60_000);
  }

  async load(): Promise<void> {
    if (this.auth.stale()) return;
    const [moments, views] = await Promise.all([
      this.supabase.from('moments').select('*').order('created_at').returns<MomentRow[]>(),
      this.supabase.from('moment_views').select('*').returns<MomentViewRow[]>(),
    ]);
    if (moments.error || views.error) return;
    const list = (moments.data ?? []).map(toMoment);
    this.all.set(list);
    this.views.set((views.data ?? []).map(toMomentView));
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
  async add(file: File, caption: string | null): Promise<Moment> {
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
      const paths = momentPaths(me, id, videoExtension(file.type, file.name));
      main = { path: paths.path, body: file, type: file.type || 'video/quicktime' };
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

    const uploaded = await storage.upload(main.path, main.body, { contentType: main.type, upsert: false });
    if (uploaded.error) throw new MomentError(/size|large|exceed/i.test(uploaded.error.message) ? 'videoTooBig' : 'upload');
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
    if (!this.unseen().length) void this.dismissNotifications();
    await this.supabase.from('moment_views').upsert({ moment_id: moment.id, viewer: me }, { onConflict: 'moment_id,viewer', ignoreDuplicates: true });
  }

  /** Fecha os avisos de "momento novo" que ficaram no ecrã de bloqueio / centro de notificações. */
  private async dismissNotifications(): Promise<void> {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const shown = (await registration?.getNotifications({ tag: 'moment_added' })) ?? [];
      shown.forEach((notification) => notification.close());
    } catch {
      // Sem service worker (ou sem permissão): não há avisos para fechar.
    }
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
    const wanted = paths.filter((p) => !this.urls().has(p));
    if (!wanted.length) return;
    const { data, error } = await this.supabase.storage.from(BUCKET).createSignedUrls(wanted, URL_TTL_SECONDS);
    if (error || !data) return;
    const next = new Map(this.urls());
    for (const item of data) if (item.path && item.signedUrl) next.set(item.path, item.signedUrl);
    this.urls.set(next);
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-moments')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moments' }, () => void this.load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'moment_views' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
