import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { compressImage } from './image-compress';
import {
  activeMoments,
  Moment,
  momentPaths,
  MomentRow,
  MomentView,
  MomentViewRow,
  toMoment,
  toMomentView,
  unseenMoments,
  viewOf,
} from './moments.logic';
import { checkFile } from './photos.logic';
import { PhotoError } from './photos.service';
import { SupabaseService } from './supabase.service';

const BUCKET = 'moments';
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

  /** Comprime a foto, envia-a (e a miniatura) e partilha-a. Se algo falhar a meio, não fica lixo no bucket. */
  async add(file: File, caption: string | null): Promise<Moment> {
    const check = checkFile(file);
    if (check !== 'ok') throw new PhotoError(check);
    const me = this.auth.userId();
    if (!me) throw new PhotoError('upload');

    let compressed;
    try {
      compressed = await compressImage(file);
    } catch {
      throw new PhotoError('unsupported');
    }

    const id = crypto.randomUUID();
    const { path, thumbPath } = momentPaths(me, id);
    const storage = this.supabase.storage.from(BUCKET);
    const full = await storage.upload(path, compressed.full, { contentType: 'image/jpeg', upsert: false });
    if (full.error) throw new PhotoError('upload');
    const thumb = await storage.upload(thumbPath, compressed.thumb, { contentType: 'image/jpeg', upsert: false });
    if (thumb.error) {
      await storage.remove([path]);
      throw new PhotoError('upload');
    }

    const { data, error } = await this.supabase
      .from('moments')
      .insert({ id, path, thumb_path: thumbPath, width: compressed.width, height: compressed.height, caption })
      .select('*')
      .single<MomentRow>();
    if (error || !data) {
      await storage.remove([path, thumbPath]);
      throw new PhotoError('upload');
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
