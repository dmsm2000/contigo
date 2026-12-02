import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { PROMPT_SNOOZE_DAYS, shouldPromptPush } from '../../core/push.logic';
import { PushService } from '../../core/push.service';

const STORAGE_KEY = 'contigo.pushPromptUntil';
/** O convite espera uns segundos depois de a app abrir, para não aparecer por cima do ecrã de abertura. */
const SHOW_AFTER_MS = 2500;

/** O convite, ao abrir a app, para ligar os avisos. Só aparece se este telemóvel ainda os pode ligar, e o toque é que pede a autorização. */
@Component({
  selector: 'app-push-prompt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    @if (visible()) {
      <section class="prompt" role="dialog" [attr.aria-label]="'push.promptTitle' | transloco">
        <span class="icon" aria-hidden="true">🔔</span>
        <div class="text">
          <strong>{{ 'push.promptTitle' | transloco }}</strong>
          <small>{{ 'push.promptText' | transloco }}</small>
        </div>
        <div class="actions">
          <button class="ct-btn go" type="button" [disabled]="push.busy()" (click)="enable()">{{ 'push.enable' | transloco }}</button>
          <button class="later" type="button" (click)="later()">{{ 'push.later' | transloco }}</button>
        </div>
      </section>
    }
  `,
  styles: `
    .prompt {
      position: fixed;
      z-index: 50;
      left: 12px;
      right: 12px;
      bottom: calc(var(--ct-tabbar, 84px) + env(safe-area-inset-bottom, 0px) + 12px);
      max-width: 520px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      padding: 16px;
      border-radius: 24px;
      background: var(--ct-sf);
      /* A sombra acompanha a cor do texto e é leve: no modo claro, uma sombra preta pesada parecia uma mancha. */
      box-shadow:
        0 8px 28px color-mix(in srgb, var(--ct-tx) 14%, transparent),
        inset 0 0 0 1px var(--ct-ln);
      animation: up 500ms var(--ct-ease-spring, cubic-bezier(0.2, 0.9, 0.3, 1.2)) both;
    }
    .icon {
      font-size: 28px;
      line-height: 1;
      align-self: start;
    }
    .text {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    strong {
      font-size: 15px;
      color: var(--ct-tx);
    }
    small {
      font-size: 13px;
      line-height: 1.4;
      color: var(--ct-mu);
    }
    .actions {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }
    .go {
      flex: 1;
    }
    .later {
      min-height: 44px;
      padding: 0 14px;
      border: none;
      background: none;
      color: var(--ct-mu);
      font: 600 14px var(--ion-font-family);
      cursor: pointer;
    }
    @keyframes up {
      from {
        opacity: 0;
        transform: translateY(24px);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .prompt {
        animation: none;
      }
    }
  `,
})
export class PushPromptComponent {
  protected readonly push = inject(PushService);
  private readonly ready = signal(false);
  private readonly snoozedUntil = signal<number | null>(this.read());

  protected readonly visible = computed(() => this.ready() && shouldPromptPush(this.push.state(), this.snoozedUntil(), Date.now()));

  constructor() {
    setTimeout(() => this.ready.set(true), SHOW_AFTER_MS);
  }

  protected enable(): void {
    void this.push.enable();
  }

  protected later(): void {
    const until = Date.now() + PROMPT_SNOOZE_DAYS * 86_400_000;
    this.snoozedUntil.set(until);
    try {
      localStorage.setItem(STORAGE_KEY, String(until));
    } catch {
      // Sem armazenamento: esconde-se só até a app voltar a abrir.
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
