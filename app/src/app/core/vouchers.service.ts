import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { todayIso } from './availability.logic';
import { afterDone, availableToMe, pendingForMe, toVoucher, Voucher, VoucherRow, VoucherStatus } from './vouchers.logic';
import { SupabaseService } from './supabase.service';

export interface VoucherInput {
  forUser: string;
  title: string;
  details: string | null;
  emoji: string;
  validUntil: string | null;
  uses: number;
}

/** Os vales dos dois. Atualizam-se sozinhos quando o outro cria, pede, cumpre ou apaga algum. */
@Injectable({ providedIn: 'root' })
export class VouchersService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;

  readonly items = signal<Voucher[]>([]);
  readonly loaded = signal(false);
  readonly loadFailed = signal(false);

  /** Os pedidos que tenho de cumprir (para o número na página Nós). */
  readonly pending = computed(() => pendingForMe(this.items(), this.auth.userId()));
  /** Os vales que tenho para usar. */
  readonly available = computed(() => availableToMe(this.items(), this.auth.userId(), todayIso()));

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
          this.loaded.set(false);
        }
      });
    });
  }

  async load(): Promise<void> {
    // Com a sessão só guardada (sem rede), um pedido iria como anónimo: espera-se pela renovação.
    if (this.auth.stale()) return;
    const { data, error } = await this.supabase
      .from('vouchers')
      .select('id, created_by, for_user, title, details, emoji, status, valid_until, uses, used, requested_at, done_at, created_at')
      .order('created_at', { ascending: false })
      .returns<VoucherRow[]>();
    if (error || !data) {
      this.loadFailed.set(true);
      return;
    }
    this.loadFailed.set(false);
    this.items.set(data.map(toVoucher));
    this.loaded.set(true);
  }

  async add(input: VoucherInput): Promise<void> {
    const { error } = await this.supabase.from('vouchers').insert({
      for_user: input.forUser,
      title: input.title,
      details: input.details,
      emoji: input.emoji,
      valid_until: input.validUntil,
      uses: input.uses,
    });
    if (error) throw error;
    await this.load();
  }

  /** Só quem deu o vale o pode mudar (a base de dados recusa aos outros). */
  async edit(id: string, input: VoucherInput): Promise<void> {
    const { error } = await this.supabase
      .from('vouchers')
      .update({
        for_user: input.forUser,
        title: input.title,
        details: input.details,
        emoji: input.emoji,
        valid_until: input.validUntil,
        uses: input.uses,
      })
      .eq('id', id);
    if (error) throw error;
    await this.load();
  }

  /**
   * Pedir (só quem o tem), desistir de pedir, ou dar como cumprido. Num vale de várias vezes, cumprir conta uma vez e
   * o vale volta a "por usar" até à última. Devolve o vale como fica.
   */
  async setStatus(id: string, status: VoucherStatus): Promise<Voucher | null> {
    // Muda logo no ecrã e volta atrás se a base de dados recusar.
    const before = this.items();
    const change = (v: Voucher): Voucher => (status === 'done' ? afterDone(v) : { ...v, status });
    const updated = before.find((v) => v.id === id);
    this.items.update((items) => items.map((v) => (v.id === id ? change(v) : v)));
    const { error } = await this.supabase.from('vouchers').update({ status }).eq('id', id);
    if (error) {
      this.items.set(before);
      throw error;
    }
    await this.load();
    return updated ? change(updated) : null;
  }

  async remove(id: string): Promise<void> {
    const before = this.items();
    this.items.update((items) => items.filter((v) => v.id !== id));
    const { error } = await this.supabase.from('vouchers').delete().eq('id', id);
    if (error) {
      this.items.set(before);
      throw error;
    }
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-vouchers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vouchers' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
