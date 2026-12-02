import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { todayIso } from './availability.logic';
import { DrawService } from './draw.service';
import { badgeNumber, nextEncounter } from './meetings.logic';
import { MeetingsService } from './meetings.service';

const STORAGE_KEY = 'contigo.badge';

/**
 * DESLIGADO por agora (não é injetado em lado nenhum): volta quando houver notificações push, que atualizam o número
 * com a app fechada. Para ligar: inject(BadgeService) em app.ts e a opção nas Definições.
 *
 * O número no ícone da app: os dias (ou, nas últimas 24 h, as horas) que faltam para o próximo encontro.
 *
 * Limites do iPhone: só funciona na app instalada no ecrã principal, com as notificações autorizadas, e o número só
 * muda quando a app corre (ao abrir, ou enquanto está aberta). Fechada durante dias, o ícone fica com o último número.
 */
@Injectable({ providedIn: 'root' })
export class BadgeService {
  private readonly meetings = inject(MeetingsService);
  private readonly draws = inject(DrawService);

  /** O telemóvel sabe pôr números no ícone. */
  readonly supported = typeof navigator !== 'undefined' && 'setAppBadge' in navigator;
  readonly enabled = signal(this.readEnabled());
  /** As notificações foram recusadas: sem elas o iPhone não mostra o número. */
  readonly blocked = signal(typeof Notification !== 'undefined' && Notification.permission === 'denied');

  private readonly now = signal(Date.now());
  readonly value = computed(() => {
    const now = new Date(this.now());
    return badgeNumber(nextEncounter(this.meetings.items(), this.draws.active(), todayIso(now)), now);
  });

  constructor() {
    if (!this.supported) return;
    // De minuto a minuto, e sempre que a app vai para segundo plano ou volta (é o número que fica no ícone).
    setInterval(() => this.now.set(Date.now()), 60_000);
    document.addEventListener('visibilitychange', () => this.now.set(Date.now()));
    effect(() => {
      const value = this.value();
      if (!this.enabled() || !value) void this.clear();
      else void (navigator as Navigator & { setAppBadge(n: number): Promise<void> }).setAppBadge(value).catch(() => undefined);
    });
  }

  /** Liga ou desliga. Ao ligar, pede autorização para notificações (o iPhone exige-a para mostrar o número). */
  async setEnabled(on: boolean): Promise<void> {
    if (on && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const answer = await Notification.requestPermission().catch(() => 'denied' as NotificationPermission);
      this.blocked.set(answer === 'denied');
      if (answer !== 'granted') return;
    }
    this.enabled.set(on);
    try {
      localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      // Sem armazenamento (navegação privada): vale só enquanto a app está aberta.
    }
  }

  private clear(): Promise<void> {
    return (navigator as Navigator & { clearAppBadge(): Promise<void> }).clearAppBadge().catch(() => undefined);
  }

  private readEnabled(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
