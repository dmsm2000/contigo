import { Component, input } from '@angular/core';

/** Partículas de pólen: posição, tamanho, duração e atraso, fixos (sempre iguais) para não pesar. */
const MOTES = Array.from({ length: 22 }, (_, index) => ({
  x: `${(index * 47) % 100}%`,
  size: `${2 + (index % 4)}px`,
  duration: `${16 + ((index * 7) % 14)}s`,
  delay: `-${(index * 3.3) % 20}s`,
  sway: `${((index % 5) - 2) * 14}px`,
}));

/**
 * O fundo vivo do guia: luzes quentes que se mexem devagar (como velas) e pólen a subir. Fica por trás de tudo e muda
 * com o momento: mais escuro quando é para ouvir, mais quente no fim.
 */
@Component({
  selector: 'app-guide-ambience',
  template: `
    <div class="blob b1"></div>
    <div class="blob b2"></div>
    <div class="blob b3"></div>
    @for (mote of motes; track $index) {
      <span class="mote" [style.left]="mote.x" [style.width]="mote.size" [style.height]="mote.size" [style.animation-duration]="mote.duration" [style.animation-delay]="mote.delay" [style.--sway]="mote.sway"></span>
    }
    <div class="vignette"></div>
  `,
  styleUrl: './ambience.component.scss',
  host: { 'aria-hidden': 'true', '[class]': 'mood()' },
})
export class GuideAmbience {
  /** warm: os passos; dim: ouvir e ficar quieta; glow: a palavra; celebrate: o fim. */
  readonly mood = input<'warm' | 'dim' | 'glow' | 'celebrate'>('warm');
  protected readonly motes = MOTES;
}
