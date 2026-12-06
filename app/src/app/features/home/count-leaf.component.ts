import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** Mede o desenho dos algarismos (não a caixa): o quanto a tinta fica à direita (+) ou à esquerda (−) do centro. */
function inkOffset(text: string, font: string, letterSpacing: string): number {
  if (typeof document === 'undefined') return 0;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return 0;
  ctx.font = font;
  ctx.letterSpacing = letterSpacing;
  const m = ctx.measureText(text);
  return (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 - m.width / 2;
}

/**
 * O número grande do cartão do próximo encontro: "12" com "dias" por baixo, sem cartão à volta, a brilhar de leve. A
 * menos de 24 h passa a "5h 12m". Nos últimos dias o número bate devagar, como um coração.
 */
@Component({
  selector: 'app-count-leaf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--leaf-size.px]': 'size()' },
  template: `
    @if (time(); as t) {
      <span class="num time" [class.near]="near()" aria-hidden="true">
        @if (t.h > 0) {
          <span class="part"><b>{{ t.h }}</b><i>h</i></span>
        }
        <span class="part"><b>{{ t.m }}</b><i>m</i></span>
      </span>
    } @else {
      <span class="num" [class.near]="near()" [style.left.px]="-optical()" aria-hidden="true">{{ value() }}</span>
    }
    <span class="unit" aria-hidden="true">{{ unit() }}</span>
  `,
  styles: `
    :host {
      flex: none;
      min-width: calc(var(--leaf-size, 88px) + 4px);
      display: flex;
      flex-direction: column;
      align-items: center;
      color: #ffffff;
    }
    .num {
      position: relative;
      display: block;
      text-align: center;
      font: 700 var(--leaf-size, 88px)/0.9 var(--ct-font-display);
      letter-spacing: -0.03em;
      text-shadow:
        0 0 28px rgba(255, 255, 255, 0.35),
        0 4px 18px rgba(0, 0, 0, 0.25);
      font-variant-numeric: tabular-nums;
    }
    .time {
      padding-left: 0.03em;
      display: flex;
      align-items: baseline;
      justify-content: center;
      gap: 8px;
      font-size: calc(var(--leaf-size, 88px) * 0.52);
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
  /** O tamanho do número (px). No Início, mais pequeno para o cartão ficar mais baixo. */
  readonly size = input(88);

  private readonly fontsReady = signal(false);
  /** Alguns algarismos (o "1") têm a tinta mais para um lado: desloca-se o número para o desenho ficar mesmo ao centro. */
  protected readonly optical = computed(() => {
    if (!this.fontsReady()) return 0;
    const size = this.size();
    return inkOffset(String(this.value()), `700 ${size}px Fredoka`, `${(-0.03 * size).toFixed(2)}px`);
  });

  constructor() {
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.load('700 88px Fredoka').then(() => this.fontsReady.set(true), () => undefined);
    }
  }
}
