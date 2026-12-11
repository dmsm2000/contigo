import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { ConnectivityService } from './connectivity.service';
import { addDelay, activeOf, etaWith, Journey, JourneyRow, journeyOf, JourneyTarget, stageOf, toJourney } from './journey.logic';
import { SupabaseService } from './supabase.service';

/** O código do Postgres para "já existe": a linha já tinha sido criada (por exemplo, noutro toque quase ao mesmo tempo). */
const DUPLICATE = '23505';

export class JourneyError extends Error {
  constructor(readonly reason: 'offline' | 'save') {
    super(reason);
    this.name = 'JourneyError';
  }
}

export type JourneyStep = 'departed' | 'landed' | 'arrived';

const COLUMN = { departed: 'departed_at', landed: 'landed_at', arrived: 'arrived_at' } as const;
const FIELD = { departed: 'departedAt', landed: 'landedAt', arrived: 'arrivedAt' } as const;

/**
 * "A caminho": quem viaja vai avisando onde está. Cada passo é uma escrita; os avisos ao outro nascem de gatilhos na
 * base de dados. Atualiza-se sozinha quando o outro dá um passo.
 */
@Injectable({ providedIn: 'root' })
export class JourneyService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private readonly connectivity = inject(ConnectivityService);
  private channel: RealtimeChannel | null = null;

  readonly items = signal<Journey[]>([]);
  readonly loaded = signal(false);
  /** "Agora", para esconder o que já passou do tempo sem esperar por uma recarga. */
  private readonly now = signal(Date.now());

  /** As deslocações do outro que interessam agora (em curso, ou chegadas há pouco). */
  readonly partnerActive = computed(() => {
    const me = this.auth.userId();
    const others = new Set(this.items().map((journey) => journey.userId).filter((id) => id !== me));
    return [...others].flatMap((id) => activeOf(this.items(), id, this.now()));
  });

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
    if (typeof window !== 'undefined') setInterval(() => this.now.set(Date.now()), 60_000);
  }

  async load(): Promise<void> {
    if (this.auth.stale()) return;
    // Só as recentes: o que é de há semanas não interessa ao Início.
    const since = new Date(Date.now() - 4 * 86_400_000).toISOString();
    const { data, error } = await this.supabase.from('journeys').select('*').gte('updated_at', since).returns<JourneyRow[]>();
    if (error || !data) return;
    this.items.set(data.map(toJourney));
    this.loaded.set(true);
  }

  /** O meu passo neste alvo, se já dei algum. */
  mine(target: Pick<JourneyTarget, 'kind' | 'id' | 'direction'>): Journey | null {
    return journeyOf(this.items(), this.auth.userId(), target);
  }

  /** Dá um passo (saí, aterrei, cheguei). Cria a linha se for o primeiro; um passo já dado não se repete. */
  async step(target: JourneyTarget, step: JourneyStep): Promise<void> {
    const at = new Date().toISOString();
    const existing = this.mine(target);
    if (existing?.[FIELD[step]]) return;
    await this.write(target, existing, { [COLUMN[step]]: at }, existing?.delayMin ?? 0);
  }

  /** Carreguei sem querer: volta um passo atrás (apaga o mais avançado que dei). Não avisa o outro. */
  async undo(target: JourneyTarget): Promise<void> {
    const existing = this.mine(target);
    const stage = stageOf(existing);
    if (!existing || stage === 'idle') return;
    await this.write(target, existing, { [COLUMN[stage]]: null }, existing.delayMin);
  }

  /** Afinal não vou atrasado: o atraso volta a zero (e a chegada prevista à do roteiro). */
  async clearDelay(target: JourneyTarget): Promise<void> {
    const existing = this.mine(target);
    if (!existing?.delayMin) return;
    await this.write(target, existing, {}, 0);
  }

  /** "Vou atrasado": soma minutos ao atraso e atualiza a chegada prevista. */
  async delay(target: JourneyTarget, extraMin: number): Promise<void> {
    const existing = this.mine(target);
    const total = addDelay(existing?.delayMin ?? 0, extraMin);
    if (total === (existing?.delayMin ?? 0)) return;
    await this.write(target, existing, {}, total);
  }

  private async write(target: JourneyTarget, existing: Journey | null, changes: Record<string, string | null>, delayMin: number): Promise<void> {
    if (!this.connectivity.online() || this.auth.stale()) throw new JourneyError('offline');
    const eta = etaWith(target.plannedMs, delayMin);
    const values = { ...changes, delay_min: delayMin, eta_at: eta === null ? null : new Date(eta).toISOString() };
    const result = existing
      ? await this.supabase.from('journeys').update(values).eq('id', existing.id)
      : await this.supabase.from('journeys').insert({
          ...values,
          trip_id: target.kind === 'trip' ? target.id : null,
          meeting_id: target.kind === 'meeting' ? target.id : null,
          direction: target.direction,
        });
    if (result.error) {
      if (result.error.code === DUPLICATE && !existing) {
        // Já existia (outro toque quase ao mesmo tempo): vê-se o que há e tenta-se de novo, uma vez.
        await this.load();
        const found = this.mine(target);
        if (found) return this.write(target, found, changes, Math.max(found.delayMin, delayMin));
      }
      throw new JourneyError('save');
    }
    await this.load();
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-journeys')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'journeys' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
