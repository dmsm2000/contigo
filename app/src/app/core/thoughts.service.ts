import { inject, Injectable, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';

/** O tempo mínimo entre dois toques (o servidor também o exige): evita dedos nervosos. */
export const THOUGHT_COOLDOWN_MS = 60_000;
const STORAGE_KEY = 'contigo.thoughtAt';

export type ThoughtResult = 'sent' | 'tooSoon' | 'failed';

/** "Estou a pensar em ti": manda um toque ao outro (aparece-lhe como aviso e nas novidades). */
@Injectable({ providedIn: 'root' })
export class ThoughtsService {
  private readonly supabase = inject(SupabaseService).client;

  /** Quando se mandou o último toque (ms), para o botão se lembrar mesmo se a app fechar. */
  readonly lastSentAt = signal<number | null>(this.read());
  readonly busy = signal(false);

  async send(): Promise<ThoughtResult> {
    this.busy.set(true);
    try {
      const { error } = await this.supabase.rpc('send_thought');
      if (error) return error.message.includes('too_soon') ? 'tooSoon' : 'failed';
      const now = Date.now();
      this.lastSentAt.set(now);
      try {
        localStorage.setItem(STORAGE_KEY, String(now));
      } catch {
        // Sem armazenamento: o botão só se lembra enquanto a app está aberta.
      }
      return 'sent';
    } catch {
      return 'failed';
    } finally {
      this.busy.set(false);
    }
  }

  private read(): number | null {
    try {
      const value = Number(localStorage.getItem(STORAGE_KEY));
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  }
}
