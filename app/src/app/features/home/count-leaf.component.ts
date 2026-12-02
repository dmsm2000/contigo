import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * O número grande do cartão do próximo encontro: "12" com "dias" por baixo, sem cartão à volta, a brilhar de leve. Nos
 * últimos dias o número bate devagar, como um coração (menos de 4 dias) e fica mais vivo no dia seguinte.
 */
@Component({
  selector: 'app-count-leaf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="num" [class.near]="near()" aria-hidden="true">{{ value() }}</span>
    <span class="unit" aria-hidden="true">{{ unit() }}</span>
  `,
  styles: `
    :host {
      flex: none;
      min-width: 92px;
      display: flex;
      flex-direction: column;
      align-items: center;
      color: #ffffff;
    }
    .num {
      font: 700 88px/0.9 var(--ct-font-display);
      letter-spacing: -0.03em;
      text-shadow:
        0 0 28px rgba(255, 255, 255, 0.35),
        0 4px 18px rgba(0, 0, 0, 0.25);
      font-variant-numeric: tabular-nums;
    }
    .unit {
      margin-top: 8px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #ffd9e8;
    }
    .near {
      animation: beat 1.8s ease-in-out infinite;
    }
    @keyframes beat {
      0%,
      100% {
        transform: scale(1);
      }
      14% {
        transform: scale(1.07);
      }
      28% {
        transform: scale(1);
      }
      42% {
        transform: scale(1.04);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .near {
        animation: none;
      }
    }
  `,
})
export class CountLeafComponent {
  /** O número de dias. */
  readonly value = input.required<number>();
  /** "dias" ou "dia", já traduzido. */
  readonly unit = input.required<string>();
  /** Faltam poucos dias: o número bate. */
  readonly near = input(false);
}
