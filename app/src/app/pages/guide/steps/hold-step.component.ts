import { Component, computed, inject, input, OnDestroy, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState, holdFraction, revealedCount } from '../../../core/guide.logic';

const PETALS = Array.from({ length: 16 }, (_, index) => index);

/**
 * O dedo pousado: um girassol fechado que abre enquanto ela mantém o dedo, com o coração a bater, uma luz que cresce e
 * a mensagem dele a aparecer palavra a palavra. Se largar antes do fim, o girassol fecha e o texto desvanece. No fim
 * fica aberto, e ela continua quando acabar de ler.
 */
@Component({
  selector: 'app-guide-hold-step',
  imports: [TranslocoPipe],
  template: `
    <div class="stage" [class.on]="holding()" [class.done]="done()" [style.--p]="held()" (pointerdown)="start($event)" (pointerup)="stop()" (pointercancel)="stop()" (contextmenu)="$event.preventDefault()" role="button" tabindex="0" [attr.aria-label]="state().prompt">
      <span class="aura" aria-hidden="true"></span>
      <span class="pulse" aria-hidden="true"></span>
      <span class="flower" aria-hidden="true">
        @for (petal of petals; track petal) {
          <span class="petal" [style.--k]="petal"></span>
        }
        <span class="disc"></span>
      </span>
    </div>
    <p class="message" aria-live="polite">
      @for (word of words(); track $index) {
        <span class="word" [class.shown]="$index < shown()">{{ word }}&ngsp;</span>
      }
    </p>
    @if (done()) {
      <button class="go" type="button" [disabled]="busy()" (click)="advance.emit()">{{ 'guide.continue' | transloco }}</button>
    } @else if (held() === 0) {
      <p class="cue">{{ 'guide.holdCue' | transloco }}</p>
    }
  `,
  styleUrl: './hold-step.component.scss',
})
export class GuideHoldStep implements OnDestroy {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly advance = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly petals = PETALS;
  protected readonly held = signal(0);
  protected readonly holding = signal(false);
  protected readonly done = signal(false);
  protected readonly words = computed(() => (this.state().payload.message ?? '').split(/\s+/).filter(Boolean));
  protected readonly shown = computed(() => (this.done() ? this.words().length : revealedCount(this.words().length, this.held())));

  private timer: ReturnType<typeof setInterval> | undefined;
  private beat: ReturnType<typeof setInterval> | undefined;
  private startedAt = 0;

  ngOnDestroy(): void {
    clearInterval(this.timer);
    clearInterval(this.beat);
  }

  protected start(event: PointerEvent): void {
    event.preventDefault();
    if (this.done() || this.holding()) return;
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // Sem captura: o dedo que sai do girassol também termina.
    }
    this.fx.unlock();
    this.fx.haptic('light');
    this.holding.set(true);
    this.startedAt = performance.now();
    const seconds = this.state().payload.seconds ?? 10;
    this.fx.heartbeat();
    this.beat = setInterval(() => this.fx.heartbeat(), 950);
    this.timer = setInterval(() => {
      const fraction = holdFraction(performance.now() - this.startedAt, seconds);
      this.held.set(fraction);
      if (fraction >= 1) this.complete();
    }, 40);
  }

  protected stop(): void {
    clearInterval(this.timer);
    clearInterval(this.beat);
    this.holding.set(false);
    // Largou antes do fim: fecha e desvanece.
    if (!this.done()) this.held.set(0);
  }

  private complete(): void {
    clearInterval(this.timer);
    clearInterval(this.beat);
    this.holding.set(false);
    this.done.set(true);
    this.held.set(1);
    this.fx.chime();
  }
}
