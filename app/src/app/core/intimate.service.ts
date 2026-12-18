import { computed, inject, Injectable, signal } from '@angular/core';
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
  readonly prompts = signal<IntimatePrompt[]>([]);
  readonly progress = signal<Progress>(new Map());
  private readonly matchRows = signal<{ prompt_id: string; together: string }[]>([]);
  readonly matches = computed<Match[]>(() => toMatches(this.prompts(), this.matchRows()));

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.lock();
    });
  }

  lock(): void {
    this.unlocked.set(false);
    this.prompts.set([]);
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
      this.supabase.from('intimate_prompts').select('id, level, position, text_pt, text_es, text_en').eq('active', true).returns<IntimatePromptRow[]>(),
      this.supabase.rpc('intimate_progress'),
      this.supabase.rpc('intimate_matches'),
    ]);
    if (prompts.error || progress.error || matches.error) throw prompts.error ?? progress.error ?? matches.error;
    this.prompts.set((prompts.data ?? []).map(toPrompt));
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
}
