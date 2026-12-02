import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { todayIso } from './availability.logic';
import { DrawService } from './draw.service';
import { badgeNumber, nextEncounter } from './meetings.logic';
import { MeetingsService } from './meetings.service';
import { PushService } from './push.service';

/**
 * O número no ícone da app: os dias que faltam para o próximo encontro. Com a app fechada, quem o muda é o aviso da
 * manhã (sw.js); com a app aberta, atualiza-se aqui. O ícone só tem um número: a unidade (dias) vem no texto do aviso.
 *
 * Só com os avisos ligados neste telemóvel (o iPhone exige a autorização das notificações para mostrar o número) e
 * com o assunto "Contagem" ativo.
 */
@Injectable({ providedIn: 'root' })
export class BadgeService {
  private readonly meetings = inject(MeetingsService);
  private readonly draws = inject(DrawService);
  private readonly push = inject(PushService);

  /** O telemóvel sabe pôr números no ícone. */
  private readonly supported = typeof navigator !== 'undefined' && 'setAppBadge' in navigator;
  private readonly now = signal(Date.now());

  private readonly enabled = computed(() => this.push.state() === 'on' && this.push.topics().includes('countdown'));
  readonly value = computed(() => {
    const now = new Date(this.now());
    return badgeNumber(nextEncounter(this.meetings.items(), this.draws.active(), todayIso(now)), now);
  });

  constructor() {
    if (!this.supported) return;
    // De minuto a minuto e sempre que a app volta ao primeiro plano (a meia-noite muda o número).
    setInterval(() => this.now.set(Date.now()), 60_000);
    document.addEventListener('visibilitychange', () => this.now.set(Date.now()));
    effect(() => {
      const value = this.value();
      const nav = navigator as Navigator & { setAppBadge(n: number): Promise<void>; clearAppBadge(): Promise<void> };
      if (!this.enabled() || !value) void nav.clearAppBadge().catch(() => undefined);
      else void nav.setAppBadge(value).catch(() => undefined);
    });
  }
}
