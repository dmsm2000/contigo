import { computed, inject, Injectable, signal } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import {
  IntimatePrompt,
  IntimatePromptRow,
  Match,
  Progress,
  toMatches,
  toProgress,
  toPrompt,
  YnmAnswer,
} from './intimate.logic';
import { applyDelta, LogEntry } from './intimate-log.logic';
import { parsePlay, PlayState } from './intimate-play.logic';
import { SupabaseService } from './supabase.service';

export type PinResult = 'ok' | 'wrong' | 'locked';

/**
 * O modo Quarto. Fica aberto só enquanto se está lá: ao sair, ou quando a app vai para segundo plano, fecha e volta a pedir
 * o PIN. As respostas não se leem: só o que cada um já respondeu e as coincidências.
 */
@Injectable({ providedIn: 'root' })
export class IntimateService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  readonly unlocked = signal(false);
  /** As perguntas do "Sim, Não, Talvez". */
  readonly prompts = signal<IntimatePrompt[]>([]);
  /** As cartas e as faces dos dados. */
  readonly playables = signal<IntimatePrompt[]>([]);
  /** A sala à distância: o jogo que os dois veem, e quem lá está. */
  readonly room = signal<PlayState | null>(null);
  readonly present = signal<Record<string, string>>({});
  readonly inRoom = signal(false);
  /** O contador: as vezes de cada dia. */
  readonly log = signal<LogEntry[]>([]);
  private channel: RealtimeChannel | null = null;
  readonly progress = signal<Progress>(new Map());
  private readonly matchRows = signal<{ prompt_id: string; together: string }[]>([]);
  readonly matches = computed<Match[]>(() => toMatches(this.prompts(), this.matchRows()));

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.lock();
    });
  }

  lock(): void {
    void this.leaveRoom();
    this.stopListening();
    this.room.set(null);
    this.present.set({});
    this.unlocked.set(false);
    this.prompts.set([]);
    this.playables.set([]);
    this.log.set([]);
    this.progress.set(new Map());
    this.matchRows.set([]);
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
    const [prompts, progress, matches] = await Promise.all([
      this.supabase.from('intimate_prompts').select('id, game, level, position, text_pt, text_es, text_en').eq('active', true).returns<IntimatePromptRow[]>(),
      this.supabase.rpc('intimate_progress'),
      this.supabase.rpc('intimate_matches'),
    ]);
    if (prompts.error || progress.error || matches.error) throw prompts.error ?? progress.error ?? matches.error;
    const all = (prompts.data ?? []).map(toPrompt);
    this.prompts.set(all.filter((p) => p.game === 'ynm'));
    this.playables.set(all.filter((p) => p.game !== 'ynm'));
    await Promise.all([this.loadRoom().catch(() => undefined), this.loadLog().catch(() => undefined)]);
    this.listen();
    this.progress.set(toProgress((progress.data ?? []) as { prompt_id: string; person: string }[]));
    this.matchRows.set((matches.data ?? []) as { prompt_id: string; together: string }[]);
  }

  /** Responde já no ecrã; a base de dados guarda por trás. */
  async answer(prompt: string, person: string, answer: YnmAnswer): Promise<void> {
    this.progress.update((current) => {
      const next = new Map(current);
      next.set(person, new Set([...(current.get(person) ?? []), prompt]));
      return next;
    });
    const { error } = await this.supabase.rpc('intimate_answer', { p_prompt: prompt, p_person: person, p_answer: answer });
    if (error) throw error;
  }

  async refreshMatches(): Promise<void> {
    const { data, error } = await this.supabase.rpc('intimate_matches');
    if (!error) this.matchRows.set((data ?? []) as { prompt_id: string; together: string }[]);
  }

  async reset(person: string = this.auth.userId() ?? ''): Promise<void> {
    const { error } = await this.supabase.rpc('intimate_reset', { p_person: person });
    if (error) throw error;
    await this.load();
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
