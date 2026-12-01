import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AuthService } from './auth.service';
import { datingSince } from './couple.logic';
import { readSnapshot, writeSnapshot } from './offline-store';
import { SupabaseService } from './supabase.service';

interface SettingRow {
  key: string;
  value: string;
}

/** As definições dos dois (por agora, o dia em que começaram a namorar). Só se lêem: marca-se a data com SQL. */
@Injectable({ providedIn: 'root' })
export class CoupleService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  private readonly rows = signal<SettingRow[]>([]);
  /** O dia em que começaram a namorar ("2026-12-05"), se já está marcado. */
  readonly datingSince = computed(() => datingSince(this.rows()));

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      // Recarrega quando a rede volta ou a app volta ao primeiro plano.
      this.auth.reload();
      untracked(() => {
        if (!userId) return this.rows.set([]);
        const saved = readSnapshot<SettingRow>(userId, 'couple-settings');
        if (saved && !this.rows().length) this.rows.set(saved);
        void this.load(userId);
      });
    });
  }

  private async load(userId: string): Promise<void> {
    // Com a sessão só guardada (sem rede), um pedido iria como anónimo: ficam as cópias.
    if (this.auth.stale()) return;
    const { data, error } = await this.supabase.from('couple_settings').select('key, value').returns<SettingRow[]>();
    if (error || !data) return;
    this.rows.set(data);
    writeSnapshot(userId, 'couple-settings', data);
  }
}
