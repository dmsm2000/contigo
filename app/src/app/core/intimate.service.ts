import { computed, inject, Injectable, signal } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { IntimatePrompt, IntimatePromptRow, LOCK_GRACE_MS, shouldLock, toPrompts } from './intimate.logic';
import { applyDelta, LogEntry } from './intimate-log.logic';
import { CardKind, parsePlay, PlayState } from './intimate-play.logic';
import { SupabaseService } from './supabase.service';

export type PinResult = 'ok' | 'wrong' | 'locked';

/**
 * O modo Quarto. Fica aberto só enquanto se está lá. Quando a app vai para segundo plano, tapa-se logo; se voltar em
 * pouco tempo (o ecrã apagou a meio de um jogo), continua; se não, fecha e volta a pedir o PIN.
 */
@Injectable({ providedIn: 'root' })
export class IntimateService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  readonly unlocked = signal(false);
  /** Tapado (a app está em segundo plano). */
  readonly covered = signal(false);
  private hiddenAt: number | null = null;
  /** As cartas, as faces dos dados e os castigos. */
  readonly playables = signal<IntimatePrompt[]>([]);
  /** As cartas que eu escrevi. */
  readonly myCards = computed(() => this.playables().filter((p) => p.author && p.author === this.auth.userId()));
  /** Quantas o outro escreveu (não se mostram: são surpresa). */
  readonly theirCards = computed(() => this.playables().filter((p) => p.author && p.author !== this.auth.userId()).length);
  /** A sala à distância: o jogo que os dois veem, e quem lá está. */
  readonly room = signal<PlayState | null>(null);
  readonly present = signal<Record<string, string>>({});
  readonly inRoom = signal(false);
  /** O contador: as vezes de cada dia. */
  readonly log = signal<LogEntry[]>([]);
  private channel: RealtimeChannel | null = null;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (!this.unlocked()) return;
        this.hiddenAt = Date.now();
        this.covered.set(true);
        // Sem tempo de graça em segundo plano a sério: se o telemóvel não voltar, fecha-se ao fim do tempo.
        setTimeout(() => {
          if (this.hiddenAt !== null && document.visibilityState === 'hidden') this.lock();
        }, LOCK_GRACE_MS + 1000);
        return;
      }
      if (this.unlocked() && shouldLock(this.hiddenAt, Date.now())) this.lock();
      else if (this.unlocked() && this.hiddenAt !== null) {
        // Voltou a tempo: o que o outro fez entretanto (a ligação pode ter caído).
        void this.loadRoom().catch(() => undefined);
        void this.loadLog().catch(() => undefined);
      }
      this.hiddenAt = null;
      this.covered.set(false);
    });
  }

  lock(): void {
    void this.leaveRoom();
    this.stopListening();
    this.hiddenAt = null;
    this.covered.set(false);
    this.room.set(null);
    this.present.set({});
    this.unlocked.set(false);
    this.playables.set([]);
    this.log.set([]);
  }

  async hasPin(): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('intimate_has_pin');
    if (error) throw error;
    return data === true;
  }

  async createPin(pin: string): Promise<void> {
    const { error } = await this.supabase.rpc('intimate_set_pin', { p_pin: pin });
    if (error) throw error;
    this.unlocked.set(true);
  }

  async changePin(current: string, pin: string): Promise<boolean> {
    const { error } = await this.supabase.rpc('intimate_set_pin', { p_pin: pin, p_current: current });
    return !error;
  }

  async checkPin(pin: string): Promise<PinResult> {
    const { data, error } = await this.supabase.rpc('intimate_check_pin', { p_pin: pin });
    if (error) throw error;
    const result = (data as PinResult) ?? 'wrong';
    if (result === 'ok') this.unlocked.set(true);
    return result;
  }

  async load(): Promise<void> {
    if (!this.unlocked()) return;
    await Promise.all([this.loadPrompts(), this.loadRoom().catch(() => undefined), this.loadLog().catch(() => undefined)]);
    this.listen();
  }

  private async loadPrompts(): Promise<void> {
    const { data, error } = await this.supabase
      .from('intimate_prompts')
      .select('id, game, level, position, text_pt, text_es, text_en, note_pt, note_es, note_en, seconds, author, mode')
      .eq('active', true)
      .neq('game', 'ynm')
      .returns<IntimatePromptRow[]>();
    if (error) throw error;
    this.playables.set(toPrompts(data ?? []));
  }

  // ---- As cartas vossas ----

  async addCard(kind: CardKind, level: number, text: string, seconds: number | null): Promise<void> {
    const { error } = await this.supabase.rpc('intimate_card_add', { p_game: kind, p_level: level, p_text: text, p_seconds: seconds });
    if (error) throw error;
    await this.loadPrompts();
  }

  async deleteCard(id: string): Promise<void> {
    this.playables.update((all) => all.filter((p) => p.id !== id));
    const { error } = await this.supabase.rpc('intimate_card_delete', { p_id: id });
    if (error) {
      await this.loadPrompts().catch(() => undefined);
      throw error;
    }
  }
  // ---- A sala à distância ----

  private async loadRoom(): Promise<void> {
    const { data, error } = await this.supabase.from('intimate_room').select('state, present').eq('id', 1).maybeSingle<{ state: unknown; present: Record<string, string> }>();
    if (error) throw error;
    this.room.set(parsePlay(data?.state));
    this.present.set(data?.present ?? {});
  }

  /** Enquanto o modo está aberto, ouve a sala: o que o outro joga e se lá está. */
  private listen(): void {
    if (!this.channel) {
      this.channel = this.supabase
        .channel('contigo-room')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'intimate_room' }, (change) => {
          const row = change.new as { state?: unknown; present?: Record<string, string> } | null;
          if (!row || !this.unlocked()) return;
          const next = parsePlay(row.state);
          const current = this.room();
          // Só se aceita o que é mais novo (ou um jogo novo).
          if (!next || !current || next.seq >= current.seq || next.game !== current.game || next.players.join() !== current.players.join()) this.room.set(next);
          this.present.set(row.present ?? {});
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'intimate_log' }, () => void this.loadLog().catch(() => undefined))
        .subscribe();
    }
  }

  /** Entra na sala (marca-se como presente). */
  async joinRoom(): Promise<void> {
    if (!this.unlocked()) return;
    this.inRoom.set(true);
    this.listen();
    await this.supabase.rpc('intimate_room_presence', { p_in: true });
    await this.loadRoom();
  }

  async leaveRoom(): Promise<void> {
    if (!this.inRoom()) return;
    this.inRoom.set(false);
    await this.supabase.rpc('intimate_room_presence', { p_in: false });
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }

  /** Muda o jogo da sala: já no ecrã, e para o outro. */
  async setRoom(state: PlayState | null): Promise<void> {
    this.room.set(state);
    const { error } = await this.supabase.from('intimate_room').update({ state: state ?? {}, updated_by: this.auth.userId(), updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) throw error;
  }

  // ---- O contador ----

  private async loadLog(): Promise<void> {
    if (!this.unlocked()) return;
    const { data, error } = await this.supabase.from('intimate_log').select('day, times').order('day').returns<LogEntry[]>();
    if (error) throw error;
    this.log.set(data ?? []);
  }

  /** Soma ou tira uma vez num dia: já no ecrã, e na base de dados (que é quem conta, se os dois carregarem ao mesmo tempo). */
  async addTimes(day: string, delta: 1 | -1): Promise<void> {
    this.log.update((entries) => applyDelta(entries, day, delta));
    const { error } = await this.supabase.rpc('intimate_log_add', { p_day: day, p_delta: delta });
    if (error) {
      await this.loadLog().catch(() => undefined);
      throw error;
    }
  }
}
