import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { HouseMove, HouseMoveRow, houseProgress, houseTotal, newestMovesFirst, toHouseMove } from './house.logic';
import { SupabaseService } from './supabase.service';

export interface HouseMoveInput {
  /** Com sinal: negativo quando se tira. */
  amount: number;
  madeOn: string;
  note: string | null;
}

/** O Coqueiro (o mealheiro da casa): os movimentos e o objetivo dos dois. Atualiza-se sozinho quando o outro mexe. */
@Injectable({ providedIn: 'root' })
export class HouseService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;

  readonly items = signal<HouseMove[]>([]);
  readonly goal = signal<number | null>(null);
  readonly loaded = signal(false);
  readonly loadFailed = signal(false);
  readonly newest = computed(() => newestMovesFirst(this.items()));
  readonly total = computed(() => houseTotal(this.items()));
  readonly progress = computed(() => houseProgress(this.total(), this.goal()));

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      // Recarrega quando a rede volta, a app volta ao primeiro plano ou a sessão se renova.
      this.auth.reload();
      untracked(() => {
        if (userId) {
          void this.load();
          this.listen();
        } else {
          this.stopListening();
          this.items.set([]);
          this.goal.set(null);
          this.loaded.set(false);
        }
      });
    });
  }

  byId(id: string): HouseMove | null {
    return this.items().find((move) => move.id === id) ?? null;
  }

  async load(): Promise<void> {
    if (this.auth.stale()) return;
    const [moves, goal] = await Promise.all([
      this.supabase.from('house_savings').select('*').order('made_on').returns<HouseMoveRow[]>(),
      this.supabase.from('house_goal').select('amount').limit(1).returns<{ amount: number | string }[]>(),
    ]);
    if (moves.error || goal.error || !moves.data || !goal.data) {
      this.loadFailed.set(true);
      return;
    }
    this.loadFailed.set(false);
    this.items.set(moves.data.map(toHouseMove));
    this.goal.set(goal.data.length ? Number(goal.data[0].amount) : null);
    this.loaded.set(true);
  }

  async add(input: HouseMoveInput): Promise<void> {
    const { data, error } = await this.supabase.from('house_savings').insert(this.toRow(input)).select('*').single<HouseMoveRow>();
    if (error || !data) throw error ?? new Error('Não foi possível guardar.');
    const move = toHouseMove(data);
    // O tempo real pode ter chegado antes da resposta.
    this.items.update((items) => [...items.filter((item) => item.id !== move.id), move]);
  }

  async update(id: string, input: HouseMoveInput): Promise<void> {
    const { data, error } = await this.supabase.from('house_savings').update(this.toRow(input)).eq('id', id).select('*').single<HouseMoveRow>();
    if (error || !data) throw error ?? new Error('Não foi possível guardar.');
    this.items.update((items) => items.map((item) => (item.id === id ? toHouseMove(data) : item)));
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase.from('house_savings').delete().eq('id', id);
    if (error) throw error;
    this.items.update((items) => items.filter((item) => item.id !== id));
  }

  /** O objetivo é dos dois: há só um. Nulo tira-o. */
  async setGoal(amount: number | null): Promise<void> {
    const table = this.supabase.from('house_goal');
    const { error } = amount === null ? await table.delete().eq('id', 1) : await table.upsert({ id: 1, amount });
    if (error) throw error;
    this.goal.set(amount);
  }

  private toRow(input: HouseMoveInput) {
    return { amount: input.amount, made_on: input.madeOn, note: input.note };
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-house')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'house_savings' }, () => void this.load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'house_goal' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
