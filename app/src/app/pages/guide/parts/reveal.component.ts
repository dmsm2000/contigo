import { Component, input, OnDestroy, OnInit, output } from '@angular/core';

const SPARKS = Array.from({ length: 18 }, (_, index) => ({ angle: `${index * 20 + (index % 3) * 6}deg`, distance: `${110 + (index % 4) * 28}px`, delay: `${(index % 5) * 40}ms` }));

/** Quanto dura o momento da letra (e o tempo até se poder continuar sozinho). */
export const REVEAL_MS = 3000;

/**
 * O momento de cada letra: o ecrã escurece, a letra nasce no meio com faíscas douradas e uma frase, e depois sobe para
 * o lugar dela na fila de cima. Tocar no ecrã passa à frente.
 */
@Component({
  selector: 'app-guide-reveal',
  template: `
    <div class="veil" (click)="finish()">
      <div class="burst" aria-hidden="true">
        @for (spark of sparks; track $index) {
          <span [style.--a]="spark.angle" [style.--r]="spark.distance" [style.animation-delay]="spark.delay"></span>
        }
      </div>
      <div class="halo" aria-hidden="true"></div>
      <p class="big" [class.word]="text().length > 1" role="status">{{ text() }}</p>
      @if (line()) {<p class="line">{{ line() }}</p>}
    </div>
  `,
  styleUrl: './reveal.component.scss',
})
export class GuideReveal implements OnInit, OnDestroy {
  readonly text = input.required<string>();
  readonly line = input('');
  readonly done = output<void>();

  protected readonly sparks = SPARKS;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private finished = false;

  ngOnInit(): void {
    this.timer = setTimeout(() => this.finish(), REVEAL_MS);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  protected finish(): void {
    if (this.finished) return;
    this.finished = true;
    clearTimeout(this.timer);
    this.done.emit();
  }
}
