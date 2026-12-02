import { computed, inject, Injectable, signal } from '@angular/core';
import { ActivityService } from './activity.service';
import { SupabaseService } from './supabase.service';

/** O tempo mínimo entre dois toques (o servidor também o exige): evita dedos nervosos. */
export const THOUGHT_COOLDOWN_MS = 60_000;
const STORAGE_KEY = 'contigo.thoughtAt';
const SEEN_KEY = 'contigo.thoughtSeenAt';

export type ThoughtResult = 'sent' | 'tooSoon' | 'failed';

/** "Estou a pensar em ti": manda um toque ao outro (aparece-lhe como aviso e nas novidades). */
@Injectable({ providedIn: 'root' })
export class ThoughtsService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly activity = inject(ActivityService);

  /** Quando se mandou o último toque (ms), para o botão se lembrar mesmo se a app fechar. */
  readonly lastSentAt = signal<number | null>(this.read());
  readonly busy = signal(false);

  /** Quando o outro mandou o último toque (a hora do servidor), se mandou. */
  readonly incomingAt = computed(() => this.activity.items().find((item) => item.kind === 'thought')?.createdAt ?? null);
  /** Até quando já vi os toques do outro (a hora do servidor do último que vi). */
  private readonly seenAt = signal<string | null>(this.readSeen());
  /** O outro está a pensar em ti e ainda não viste: o coração fica preenchido. */
  readonly incoming = computed(() => {
    const at = this.incomingAt();
    const seen = this.seenAt();
    return at !== null && (seen === null || at > seen);
  });

  /** Já vi o toque do outro (abri a pergunta): o coração volta a ficar vazio até chegar outro. */
  markSeen(): void {
    const at = this.incomingAt();
    if (!at) return;
    this.seenAt.set(at);
    try {
      localStorage.setItem(SEEN_KEY, at);
    } catch {
      // Sem armazenamento: só vale enquanto a app está aberta.
    }
  }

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

  private readSeen(): string | null {
    try {
      return localStorage.getItem(SEEN_KEY);
    } catch {
      return null;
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
