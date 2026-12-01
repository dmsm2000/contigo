import { Component, computed, inject, input, OnDestroy, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

const MAX = 40;

/**
 * Contar pétalas: um girassol que ganha uma pétala a cada + (e perde uma a cada −). Carregar e manter conta depressa.
 * A resposta é o número.
 */
@Component({
  selector: 'app-guide-counter-step',
  imports: [TranslocoPipe],
  template: `
    <div class="flower" [class.ok]="solved()" [class.shake]="shaking()" aria-hidden="true">
      @for (petal of petals(); track petal) {
        <span class="petal-wrap" [style.transform]="'rotate(' + angle(petal) + 'deg)'"><span class="petal"></span></span>
      }
      <span class="disc"><span class="count">{{ count() }}</span></span>
    </div>
    <p class="sr" aria-live="polite">{{ count() }}</p>
    <div class="controls">
      <button class="round" type="button" [disabled]="count() === 0 || solved()" (pointerdown)="hold(-1, $event)" (pointerup)="release()" (pointerleave)="release()" (pointercancel)="release()" (keydown.enter)="change(-1)" (keydown.space)="change(-1)" aria-label="−"><svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
      <button class="round" type="button" [disabled]="count() === max || solved()" (pointerdown)="hold(1, $event)" (pointerup)="release()" (pointerleave)="release()" (pointercancel)="release()" (keydown.enter)="change(1)" (keydown.space)="change(1)" aria-label="+"><svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
    </div>
    <button class="go" type="button" [disabled]="busy() || count() === 0 || solved()" (click)="answer.emit(count().toString())">{{ 'guide.counterSubmit' | transloco }}</button>
  `,
  styleUrl: './counter-step.component.scss',
})
export class GuideCounterStep implements OnDestroy {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string>();
  readonly typed = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly max = MAX;
  protected readonly count = signal(0);
  protected readonly petals = computed(() => Array.from({ length: this.count() }, (_, index) => index));
  protected readonly shaking = signal(false);
  private repeatDelay: ReturnType<typeof setTimeout> | undefined;
  private repeat: ReturnType<typeof setInterval> | undefined;

  constructor() {
    shakeWhenWrong(this.wrong, this.shaking);
  }

  ngOnDestroy(): void {
    this.release();
  }

  protected angle(index: number): number {
    return (index * 360) / Math.max(1, this.count());
  }

  protected hold(by: number, event: PointerEvent): void {
    event.preventDefault();
    this.change(by);
    this.release();
    this.repeatDelay = setTimeout(() => (this.repeat = setInterval(() => this.change(by), 110)), 420);
  }

  protected release(): void {
    clearTimeout(this.repeatDelay);
    clearInterval(this.repeat);
  }

  protected change(by: number): void {
    const next = Math.min(MAX, Math.max(0, this.count() + by));
    if (next === this.count()) return this.release();
    this.count.set(next);
    this.fx.tick();
    this.fx.haptic('light');
    this.typed.emit();
  }
}
