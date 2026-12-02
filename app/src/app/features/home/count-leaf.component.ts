import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * O número grande do cartão do próximo encontro: "12" com "dias" por baixo, sem cartão à volta, a brilhar de leve. A
 * menos de 24 h passa a "5h 12m". Nos últimos dias o número bate devagar, como um coração.
 */
@Component({
  selector: 'app-count-leaf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (time(); as t) {
      <span class="num time" [class.near]="near()" aria-hidden="true">
        @if (t.h > 0) {
          <span class="part"><b>{{ t.h }}</b><i>h</i></span>
        }
        <span class="part"><b>{{ t.m }}</b><i>m</i></span>
      </span>
    } @else {
      <span class="num" [class.near]="near()" aria-hidden="true">{{ value() }}</span>
    }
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
      display: block;
      text-align: center;
      font: 700 88px/0.9 var(--ct-font-display);
      letter-spacing: -0.03em;
      /* O espaço que o tracking negativo deixa à direita do último algarismo: compensa-se para o centro ser o real. */
      padding-left: 0.03em;
      text-shadow:
        0 0 28px rgba(255, 255, 255, 0.35),
        0 4px 18px rgba(0, 0, 0, 0.25);
      font-variant-numeric: tabular-nums;
    }
    .time {
      display: flex;
      align-items: baseline;
      justify-content: center;
      gap: 8px;
      font-size: 46px;
      line-height: 0.95;
      white-space: nowrap;
    }
    .part {
      display: inline-flex;
      align-items: baseline;
      gap: 2px;
    }
    .part b {
      font-weight: 700;
    }
    .part i {
      font-style: normal;
      font-size: 0.42em;
      font-weight: 700;
      letter-spacing: 0;
      color: #ffd9e8;
    }
    .unit {
      margin-top: 8px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.22em;
      /* O tracking também deixa um espaço depois da última letra: sem isto a palavra parece fugir para a esquerda. */
      padding-left: 0.22em;
      text-align: center;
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
  readonly value = input<number>(0);
  /** A menos de 24 h: as horas e os minutos que faltam (no lugar dos dias). */
  readonly time = input<{ h: number; m: number } | null>(null);
  /** "dias", "dia" ou "faltam", já traduzido. */
  readonly unit = input.required<string>();
  /** Faltam poucos dias: o número bate. */
  readonly near = input(false);
}
