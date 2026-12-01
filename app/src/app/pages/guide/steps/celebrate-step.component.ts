import { Component, computed, inject, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState } from '../../../core/guide.logic';
import { GuideTypewriter } from '../parts/typewriter.component';

const BURST = Array.from({ length: 34 }, (_, index) => ({
  angle: `${(index * 360) / 34 + (index % 3) * 4}deg`,
  distance: `${34 + (index % 5) * 9}vmin`,
  delay: `${(index % 6) * 35}ms`,
  size: `${8 + (index % 4) * 3}px`,
}));
const FALL = Array.from({ length: 24 }, (_, index) => ({
  x: `${(index * 37) % 100}%`,
  delay: `${(index % 8) * 0.9 + 1.2}s`,
  duration: `${8 + (index % 5) * 1.6}s`,
  size: `${16 + ((index * 5) % 16)}px`,
  emoji: index % 3 === 0,
}));
const BIG_PETALS = Array.from({ length: 20 }, (_, index) => index);

/**
 * O fim: uma explosão de pétalas a partir do meio, um girassol enorme a abrir-se atrás do texto, pétalas a cair, o
 * título escrito devagar e um acorde. No fundo, discreto, "Voltar ao início" (com um segundo toque a confirmar).
 */
@Component({
  selector: 'app-guide-celebrate-step',
  imports: [GuideTypewriter, TranslocoPipe],
  template: `
    @if (!calm()) {
    <div class="burst" aria-hidden="true">
      @for (piece of burst; track $index) {
        <span [style.--a]="piece.angle" [style.--r]="piece.distance" [style.animation-delay]="piece.delay" [style.width]="piece.size" [style.height]="piece.size"></span>
      }
    </div>
    <div class="sun" aria-hidden="true">
      @for (petal of bigPetals; track petal) {
        <span class="petal" [style.--k]="petal"></span>
      }
      <span class="disc"></span>
    </div>
    <div class="fall" aria-hidden="true">
      @for (piece of fall; track $index) {
        <span [class.emoji]="piece.emoji" [style.left]="piece.x" [style.animation-delay]="piece.delay" [style.animation-duration]="piece.duration" [style.font-size]="piece.size">{{ piece.emoji ? '🌻' : '' }}</span>
      }
    </div>
    }
    <div class="text" [class.calm]="calm()">
      @if (counter(); as c) {
        <p class="label">{{ c.label }}</p>
        <p class="count" aria-live="polite" [attr.aria-label]="c.label + ' ' + shown()">
          @for (d of digits(); track d.key) {<span class="digit">{{ d.ch }}</span>}
        </p>
      }
      @if (state().payload.headline) {
        <h1 class="headline"><app-guide-typewriter [text]="state().payload.headline!" [speed]="75" [start]="calm() ? 500 : 1300" /></h1>
      }
      @if (state().payload.message) {<p class="message">{{ state().payload.message }}</p>}
    </div>
    <button class="restart" type="button" [disabled]="busy()" (click)="askRestart()">{{ (asked() ? 'guide.restartSure' : 'guide.restart') | transloco }}</button>
  `,
  styleUrl: './celebrate-step.component.scss',
})
export class GuideCelebrateStep implements OnInit, OnDestroy {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly restart = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly burst = BURST;
  protected readonly fall = FALL;
  protected readonly bigPetals = BIG_PETALS;
  protected readonly asked = signal(false);
  private timers: ReturnType<typeof setTimeout>[] = [];

  /** O contador do fim ("Dia 01"): começa em 0 e sobe até ao valor. */
  protected readonly counter = computed(() => {
    const c = this.state().payload.counter;
    return c ? { label: c.label, to: Math.max(0, Math.floor(c.to)) } : null;
  });
  /** Um fim calmo: sem explosão, sem girassol e sem pétalas a cair, só o texto. */
  protected readonly calm = computed(() => !!this.state().payload.calm);
  protected readonly shown = signal(0);
  protected readonly digits = computed(() => String(this.shown()).padStart(2, '0').split('').map((ch, index) => ({ ch, key: `${index}:${ch}` })));

  ngOnInit(): void {
    if (!this.calm()) this.timers.push(setTimeout(() => this.fx.bloom(), 250));
    const to = this.counter()?.to ?? 0;
    // Depois da explosão, o número sobe até ao dia.
    for (let n = 1; n <= to; n++) {
      this.timers.push(
        setTimeout(() => {
          this.shown.set(n);
          this.fx.chime();
          this.fx.haptic('success');
        }, 2300 + (n - 1) * 800),
      );
    }
  }

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
  }

  /** Pede um segundo toque antes de recomeçar: no fim ninguém quer recomeçar por engano. */
  protected askRestart(): void {
    if (!this.asked()) {
      this.asked.set(true);
      this.timers.push(setTimeout(() => this.asked.set(false), 4000));
      return;
    }
    this.asked.set(false);
    this.restart.emit();
  }
}
