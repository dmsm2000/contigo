import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AlertController, IonIcon, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { heart, heartOutline } from 'ionicons/icons';
import { relativeTime } from '../../core/audit.logic';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';
import { ThoughtsService } from '../../core/thoughts.service';

/** Os coraçõezinhos que sobem quando se manda o toque. */
const HEARTS = [
  { x: -16, size: 12, delay: 0, drift: -8 },
  { x: 0, size: 16, delay: 70, drift: 6 },
  { x: 16, size: 12, delay: 30, drift: -4 },
  { x: -6, size: 10, delay: 130, drift: 10 },
];

/**
 * "Estou a pensar em ti", discreto: um coração na barra de cima. Ao tocar, pergunta se se quer mandar um toque ao outro.
 * Quando é o outro que manda, o coração fica preenchido (e a bater) até se ver.
 */
@Component({
  selector: 'app-thinking-heart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon, TranslocoPipe],
  template: `
    <button class="ct-icon-btn heart" type="button" [class.incoming]="thoughts.incoming()" [attr.aria-label]="(thoughts.incoming() ? 'thinking.incomingLabel' : 'thinking.button') | transloco: { name: partnerName() }" (click)="open()">
      <ion-icon [name]="thoughts.incoming() ? 'heart' : 'heart-outline'" aria-hidden="true"></ion-icon>
      @if (burst()) {
        @for (h of hearts; track $index) {
          <i class="fly" aria-hidden="true" [style.--x.px]="h.x" [style.--drift.px]="h.drift" [style.font-size.px]="h.size" [style.animation-delay.ms]="h.delay">💗</i>
        }
      }
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .heart {
      position: relative;
    }
    .incoming {
      color: var(--ct-ac);
    }
    .incoming ion-icon {
      animation: beat 1.8s ease-in-out infinite;
    }
    .fly {
      position: absolute;
      left: 50%;
      top: 50%;
      font-style: normal;
      pointer-events: none;
      opacity: 0;
      animation: fly 1.2s var(--ct-ease) both;
    }
    @keyframes beat {
      0%,
      100% {
        transform: scale(1);
      }
      14% {
        transform: scale(1.2);
      }
      28% {
        transform: scale(1);
      }
      42% {
        transform: scale(1.1);
      }
    }
    @keyframes fly {
      0% {
        opacity: 0;
        transform: translate(calc(-50% + var(--x)), -50%) scale(0.4);
      }
      15% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform: translate(calc(-50% + var(--x) + var(--drift)), -90px) scale(1.15);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .incoming ion-icon,
      .fly {
        animation: none;
      }
    }
  `,
})
export class ThinkingHeartComponent {
  protected readonly thoughts = inject(ThoughtsService);
  private readonly profile = inject(ProfileService);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);

  protected readonly hearts = HEARTS;
  protected readonly burst = signal(false);

  protected readonly partnerName = computed(() => this.profile.partner()?.name || this.transloco.translate('activity.theOther'));

  constructor() {
    addIcons({ heart, heartOutline });
  }

  /** Pergunta se se quer mandar o toque; se o outro tinha mandado um, diz-se também (e o coração volta a ficar vazio). */
  protected async open(): Promise<void> {
    const t = (key: string, params?: Record<string, unknown>) => this.transloco.translate(key, params);
    const name = this.partnerName();
    const incomingAt = this.thoughts.incoming() ? this.thoughts.incomingAt() : null;
    const ago = incomingAt ? relativeTime(incomingAt, this.language.language()) : '';
    const alert = await this.alerts.create({
      header: incomingAt ? t('thinking.incomingTitle', { name }) : t('thinking.dialogTitle', { name }),
      message: incomingAt
        ? t('thinking.incomingText', { ago, name })
        : t('thinking.dialogText', { name, me: this.profile.profile()?.name || '' }),
      buttons: [
        { text: t('thinking.cancel'), role: 'cancel' },
        { text: t('thinking.send'), handler: () => void this.send() },
      ],
    });
    // Abrir a pergunta já é ver o toque do outro: o coração deixa de estar preenchido.
    this.thoughts.markSeen();
    await alert.present();
  }

  private async send(): Promise<void> {
    this.haptic();
    const result = await this.thoughts.send();
    if (result === 'sent') {
      this.burst.set(true);
      setTimeout(() => this.burst.set(false), 1500);
    }
    const key = result === 'sent' ? 'thinking.sentToast' : result === 'tooSoon' ? 'thinking.tooSoon' : 'thinking.failed';
    const toast = await this.toasts.create({
      message: this.transloco.translate(key, { name: this.partnerName() }),
      duration: 2200,
      position: 'top',
    });
    await toast.present();
  }

  private haptic(): void {
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate([12, 60, 18]);
    } catch {
      // Sem vibração (o iPhone não a deixa às páginas): só a animação.
    }
  }
}
