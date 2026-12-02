import { computed, effect, inject, Injectable } from '@angular/core';
import { ActivityService } from './activity.service';
import { PushService } from './push.service';

/**
 * O número no ícone da app: as novidades por ver, o mesmo número do sininho. Com a app fechada, quem o muda é cada aviso
 * que chega (public/sw.js, o número vem no aviso); com a app aberta, acerta-se aqui, e fica a zero quando se veem as
 * novidades. Só com os avisos ligados neste telemóvel (o iPhone exige a autorização das notificações para mostrar o número).
 */
@Injectable({ providedIn: 'root' })
export class BadgeService {
  private readonly activity = inject(ActivityService);
  private readonly push = inject(PushService);

  private readonly supported = typeof navigator !== 'undefined' && 'setAppBadge' in navigator;
  private readonly enabled = computed(() => this.push.state() === 'on');

  constructor() {
    if (!this.supported) return;
    effect(() => {
      // Só depois de as novidades carregarem: antes disso o número seria 0 e apagava o que lá está.
      if (!this.activity.loaded()) return;
      const value = this.enabled() ? this.activity.unread() : 0;
      const nav = navigator as Navigator & { setAppBadge(n: number): Promise<void>; clearAppBadge(): Promise<void> };
      if (value > 0) void nav.setAppBadge(value).catch(() => undefined);
      else void nav.clearAppBadge().catch(() => undefined);
    });
  }
}
