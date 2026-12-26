import { Component, computed, input } from '@angular/core';

/** Onde fica cada coco, à volta da copa. */
const SPOTS: readonly (readonly [number, number])[] = [
  [88, 82], [104, 84], [96, 91], [79, 88], [112, 91], [87, 98], [104, 99], [73, 97], [118, 100], [95, 107],
];

/**
 * O coqueiro da casa: cresce com o que já se juntou (`share`, 0 a 1), ganha um coco por cada 10%, e a casa ao lado
 * acende-se quando se chega ao objetivo. É só um desenho: o valor e a percentagem vão escritos ao lado.
 */
@Component({
  selector: 'app-palm',
  template: `
    <svg viewBox="0 36 200 170" aria-hidden="true">
      <ellipse cx="100" cy="184" rx="96" ry="22" fill="#e9c98f" />
      <g class="home" [class.done]="done()">
        <path d="M136 146L158 126L180 146V176H136Z" fill="#fff8ea" />
        <path d="M130 149L158 123L186 149" fill="none" stroke="#f0654a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="152" y="156" width="12" height="20" rx="2" fill="#74432b" />
        <rect class="window" x="141" y="153" width="8" height="8" rx="1.5" fill="#f5b23d" />
        <rect class="window" x="167" y="153" width="8" height="8" rx="1.5" fill="#f5b23d" />
      </g>
      <g class="tree" [style.transform]="grow()">
        <path d="M66 180C72 146 78 112 92 76L102 79C92 112 88 146 86 180Z" fill="#a8714e" />
        <path d="M71 158L87 160M75 138L89 140M80 118L93 121M86 98L98 101" stroke="#74432b" stroke-width="3" stroke-linecap="round" />
        <g class="crown">
          @for (leaf of leaves; track $index) {
            <path d="M0 0C16 -24 50 -28 72 2C50 -10 24 -6 0 0Z" [attr.transform]="leaf.at" [attr.fill]="leaf.fill" />
          }
          @for (spot of nuts(); track $index) {
            <circle [attr.cx]="spot[0]" [attr.cy]="spot[1]" r="7.5" fill="#74432b" stroke="#54301f" stroke-width="1.5" />
          }
        </g>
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
      overflow: visible;
    }

    .tree {
      transform-origin: 76px 180px;
      transition: transform 1s var(--ct-ease);
      animation: palm-grow 1.1s var(--ct-ease) backwards;
    }

    .crown {
      transform-origin: 97px 78px;
      animation: palm-sway 5s ease-in-out infinite alternate;
    }

    .home {
      opacity: 0.35;
      transition: opacity 0.8s var(--ct-ease);

      .window {
        opacity: 0;
      }

      &.done,
      &.done .window {
        opacity: 1;
      }
    }

    @keyframes palm-grow {
      from {
        transform: scale(0.2);
      }
    }

    @keyframes palm-sway {
      from {
        transform: rotate(-2deg);
      }
      to {
        transform: rotate(2.5deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .tree,
      .crown,
      .home {
        animation: none;
        transition: none;
      }
    }
  `,
})
export class PalmComponent {
  /** Quanto já cresceu; nulo quando ainda não há objetivo. */
  readonly share = input.required<number | null>();
  readonly coconuts = input(0);
  readonly done = input(false);

  protected readonly leaves = [
    { at: 'translate(97 78) scale(-1 1) rotate(38)', fill: '#1b7748' },
    { at: 'translate(97 78) rotate(38)', fill: '#1b7748' },
    { at: 'translate(97 78) scale(-1 1) rotate(4)', fill: '#2f9e62' },
    { at: 'translate(97 78) rotate(4)', fill: '#2f9e62' },
    { at: 'translate(97 78) scale(-0.9 0.9) rotate(-34)', fill: '#4fbf7f' },
    { at: 'translate(97 78) scale(0.9) rotate(-34)', fill: '#4fbf7f' },
  ];
  protected readonly nuts = computed(() => SPOTS.slice(0, this.coconuts()));
  protected readonly grow = computed(() => `scale(${0.62 + 0.38 * (this.share() ?? 0.3)})`);
}
