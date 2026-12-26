import { Component, computed, input } from '@angular/core';

let nextId = 0;

/**
 * Meio coco em corte, que se enche conforme o que ainda há para gastar este mês (0 = vazio, 1 = cheio). É só um desenho:
 * o valor e a barra ao lado dizem o mesmo por extenso, por isso fica fora dos leitores de ecrã.
 */
@Component({
  selector: 'app-coco-level',
  template: `
    <svg viewBox="14 12 92 100" aria-hidden="true">
      <defs>
        <clipPath [attr.id]="clip"><path d="M33 60C33 82 45 96 60 96C75 96 87 82 87 60Z" /></clipPath>
      </defs>
      <path d="M20 60C20 92 38 109 60 109C82 109 100 92 100 60Z" fill="#a8714e" />
      <path d="M26 60C26 88 41 103 60 103C79 103 94 88 94 60Z" fill="#fff8ea" />
      <path d="M33 60C33 82 45 96 60 96C75 96 87 82 87 60Z" fill="#2f190f" />
      <g [attr.clip-path]="'url(#' + clip + ')'">
        <g class="drink" [style.transform]="shift()">
          <rect x="30" y="62" width="60" height="40" fill="#f8d59b" />
          <rect x="30" y="62" width="60" height="3.5" fill="#f5b23d" />
        </g>
      </g>
      <g fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M52 86L37 23L28 20" stroke="#f0654a" />
        <path d="M68 86L83 23L92 20" stroke="#f5b23d" />
      </g>
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
    }

    svg {
      width: 100%;
      height: 100%;
    }

    .drink {
      transition: transform 0.9s var(--ct-ease);
      animation: coco-fill 1.1s var(--ct-ease) backwards;
    }

    @keyframes coco-fill {
      from {
        transform: translateY(36px);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .drink {
        transition: none;
        animation: none;
      }
    }
  `,
})
export class CocoLevelComponent {
  /** Um nome por coco: o do Início e o das Despesas podem estar os dois na página. */
  protected readonly clip = `coco-hollow-${nextId++}`;
  readonly level = input.required<number>();
  /** O interior tem 34 de altura: a bebida desce o que falta para estar cheio. */
  protected readonly shift = computed(() => `translateY(${(1 - Math.max(0, Math.min(1, this.level()))) * 34}px)`);
}
