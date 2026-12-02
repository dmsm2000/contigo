import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ProfileService } from '../../core/profile.service';
import { THOUGHT_COOLDOWN_MS, ThoughtsService } from '../../core/thoughts.service';

/** Os coraçõezinhos que sobem quando se manda o toque: cada um com o seu sítio, tamanho e atraso. */
const HEARTS = [
  { x: -46, size: 18, delay: 0, drift: -14 },
  { x: -22, size: 26, delay: 90, drift: 10 },
  { x: 0, size: 32, delay: 30, drift: -6 },
  { x: 24, size: 22, delay: 140, drift: 16 },
  { x: 48, size: 16, delay: 60, drift: -10 },
  { x: -8, size: 20, delay: 200, drift: 8 },
];

/** "Estou a pensar em ti": um botão no Início que manda um toque ao outro. */
@Component({
  selector: 'app-thinking-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    <button class="think" type="button" [class.sent]="resting()" [disabled]="thoughts.busy() || resting()" (click)="send()">
      <span class="heart" aria-hidden="true">
        <span class="h">💗</span>
        @if (burst()) {
          @for (h of hearts; track $index) {
            <i class="fly" [style.--x.px]="h.x" [style.--drift.px]="h.drift" [style.font-size.px]="h.size" [style.animation-delay.ms]="h.delay">💗</i>
          }
        }
      </span>
      <span class="text">
        <strong>{{ (resting() ? 'thinking.sent' : 'thinking.button') | transloco }}</strong>
        <small>{{ (resting() ? 'thinking.knows' : 'thinking.sub') | transloco: { name: partnerName() } }}</small>
      </span>
    </button>
    @if (message(); as text) {<p class="msg" role="status">{{ text | transloco }}</p>}
  `,
  styles: `
    :host {
      display: block;
      margin: 0 0 12px;
    }
    .think {
      position: relative;
      display: flex;
      align-items: center;
      gap: 14px;
      width: 100%;
      min-height: 64px;
      padding: 10px 18px 10px 12px;
      border: none;
      border-radius: 24px;
      background: linear-gradient(135deg, color-mix(in srgb, var(--ct-ac) 22%, var(--ct-sf)), var(--ct-sf));
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ct-ac) 35%, transparent);
      color: var(--ct-tx);
      text-align: left;
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition:
        transform var(--ct-dur-fast, 120ms) var(--ct-ease),
        opacity var(--ct-dur) var(--ct-ease);
    }
    .think:active:not(:disabled) {
      transform: scale(0.97);
    }
    .think:focus-visible {
      outline: 2px solid var(--ct-ac);
      outline-offset: 2px;
    }
    .think.sent {
      opacity: 0.85;
    }
    .heart {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--ct-acs);
      font-size: 24px;
    }
    .h {
      animation: beat 1.8s ease-in-out infinite;
    }
    .sent .h {
      animation: none;
    }
    .text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    strong {
      font-size: 16px;
    }
    small {
      font-size: 13px;
      color: var(--ct-mu);
    }
    .fly {
      position: absolute;
      left: 50%;
      top: 50%;
      font-style: normal;
      pointer-events: none;
      opacity: 0;
      animation: fly 1.3s var(--ct-ease) both;
    }
    .msg {
      margin: 6px 4px 0;
      font-size: 13px;
      color: var(--ct-mu);
    }
    @keyframes beat {
      0%,
      100% {
        transform: scale(1);
      }
      14% {
        transform: scale(1.15);
      }
      28% {
        transform: scale(1);
      }
      42% {
        transform: scale(1.08);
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
        transform: translate(calc(-50% + var(--x) + var(--drift)), -150px) scale(1.15);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .h,
      .fly {
        animation: none;
      }
    }
  `,
})
export class ThinkingButtonComponent {
  protected readonly thoughts = inject(ThoughtsService);
  private readonly profile = inject(ProfileService);
  private readonly transloco = inject(TranslocoService);

  protected readonly hearts = HEARTS;
  protected readonly burst = signal(false);
  protected readonly message = signal<string | null>(null);
  /** Agora (ms): passa a cada segundo enquanto o botão descansa, para voltar a ficar disponível sozinho. */
  private readonly now = signal(Date.now());

  protected readonly partnerName = computed(() => this.profile.partner()?.name || this.transloco.translate('activity.theOther'));
  /** Acabou de mandar: o botão descansa até passar o minuto. */
  protected readonly resting = computed(() => {
    const last = this.thoughts.lastSentAt();
    return last !== null && this.now() - last < THOUGHT_COOLDOWN_MS;
  });

  protected async send(): Promise<void> {
    this.message.set(null);
    this.haptic();
    const result = await this.thoughts.send();
    if (result === 'sent') {
      this.burst.set(true);
      this.tick();
      setTimeout(() => this.burst.set(false), 1600);
    } else {
      this.message.set(result === 'tooSoon' ? 'thinking.tooSoon' : 'thinking.failed');
    }
  }

  /** Enquanto descansa, olha para o relógio de segundo a segundo até acabar o minuto. */
  private tick(): void {
    this.now.set(Date.now());
    if (!this.resting()) return;
    setTimeout(() => this.tick(), 1000);
  }

  private haptic(): void {
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate([12, 60, 18]);
    } catch {
      // Sem vibração (o iPhone não a deixa às páginas): só a animação.
    }
  }
}
