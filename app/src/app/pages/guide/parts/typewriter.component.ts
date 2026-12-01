import { Component, computed, input } from '@angular/core';

/** Quanto tempo leva o texto a escrever-se (para o resto do passo aparecer depois dele). */
export function typingTime(text: string | null | undefined, speed = 42, start = 0): number {
  return start + (text?.length ?? 0) * speed + 260;
}

/**
 * Um texto que se escreve letra a letra, como se alguém o estivesse a escrever para ela. Só CSS (cada letra com o seu
 * atraso): não pesa e não depende de relógios.
 */
@Component({
  selector: 'app-guide-typewriter',
  template: `
    <span class="sr">{{ text() }}</span>
    <span aria-hidden="true">
      @for (word of words(); track $index; let last = $last) {
        <span class="w">
          @for (c of word; track $index) {
            <span class="c" [style.--i]="c.i">{{ c.ch }}</span>
          }
        </span>
        @if (!last) {&ngsp;}
      }
    </span>
  `,
  styles: `
    :host {
      --speed: 42ms;
      --start: 0ms;
    }
    .w {
      white-space: nowrap;
    }
    .c {
      display: inline-block;
      opacity: 0;
      animation: tw 320ms ease forwards;
      animation-delay: calc(var(--start) + var(--i) * var(--speed));
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    @keyframes tw {
      from {
        opacity: 0;
        filter: blur(5px);
        transform: translateY(5px);
      }
      to {
        opacity: 1;
        filter: none;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .c {
        animation: none;
        opacity: 1;
      }
    }
  `,
  host: { '[style.--speed.ms]': 'speed()', '[style.--start.ms]': 'start()' },
})
export class GuideTypewriter {
  readonly text = input('');
  /** Milissegundos por letra. */
  readonly speed = input(42);
  /** Quanto espera antes de começar. */
  readonly start = input(0);

  protected readonly words = computed(() => {
    let i = 0;
    return this.text()
      .split(' ')
      .map((word) => [...word].map((ch) => ({ ch, i: i++ })));
  });
}
