import { Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { letterPages } from '../../../core/guide.logic';

/** Quanto espera cada parágrafo pelo seguinte (os compridos esperam mais, até um limite: ela pode ir lendo). */
function paragraphGap(text: string): number {
  return Math.min(2600, Math.max(900, text.length * 9));
}

/** A primeira frase de cada página leva letra capitular se for comprida; as frases curtas ganham destaque. */
const CAP_MIN = 34;
const SHORT_MAX = 32;

/**
 * A carta: dividida em páginas de poucos parágrafos. Em cada página os parágrafos aparecem devagar, um a um, e no fim
 * aparece "Seguinte". Na última página, o botão do passo (que passa ao ecrã seguinte). Ela lê ao ritmo dela.
 */
@Component({
  selector: 'app-guide-letter',
  imports: [TranslocoPipe],
  template: `
    @for (p of [page()]; track p) {
      <article class="paper">
        @for (text of pages()[p]; track $index; let i = $index) {
          <p class="para" [class.cap]="i === 0 && text.length >= CAP_MIN" [class.short]="text.length <= SHORT_MAX" [style.animation-delay.ms]="starts()[i]">{{ unbreak(text) }}</p>
        }
      </article>
      <div class="foot" [style.animation-delay.ms]="pageEnd()">
        @if (pages().length > 1) {
          <span class="count" aria-hidden="true">{{ p + 1 }} / {{ pages().length }}</span>
        }
        @if (last()) {
          <button class="go" type="button" [disabled]="busy()" (click)="done.emit()">{{ button() ?? ('guide.continue' | transloco) }}</button>
        } @else {
          <button class="next" type="button" (click)="next()">{{ 'guide.letterNext' | transloco }}</button>
        }
      </div>
    }
  `,
  styleUrl: './letter.component.scss',
})
export class GuideLetter {
  protected readonly CAP_MIN = CAP_MIN;
  protected readonly SHORT_MAX = SHORT_MAX;
  readonly paragraphs = input.required<string[]>();
  readonly button = input<string | undefined>(undefined);
  readonly busy = input(false);
  readonly done = output<void>();

  private readonly fx = inject(GuideFx);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly page = signal(0);
  protected readonly pages = computed(() => letterPages(this.paragraphs()));
  protected readonly last = computed(() => this.page() >= this.pages().length - 1);
  /** Quando entra cada parágrafo da página de agora. */
  protected readonly starts = computed(() => {
    let at = 350;
    return (this.pages()[this.page()] ?? []).map((text) => {
      const start = at;
      at += paragraphGap(text);
      return start;
    });
  });
  /** O botão aparece pouco depois do último parágrafo. */
  protected readonly pageEnd = computed(() => {
    const texts = this.pages()[this.page()] ?? [];
    const lastStart = this.starts()[texts.length - 1] ?? 0;
    return lastStart + 900;
  });

  /** Uma palavra com hífen ("escolhi-te", "trazê-la") não se parte entre duas linhas: um "juntador" invisível depois do hífen. */
  protected unbreak(text: string): string {
    return text.replace(/-(?=\p{L})/gu, '-\u2060');
  }

  protected next(): void {
    if (this.last()) return;
    this.fx.unlock();
    this.fx.soft();
    this.fx.haptic('light');
    this.page.update((p) => p + 1);
    // Uma página comprida pode ter ficado a meio: a seguinte começa sempre lá em cima.
    const content = this.host.nativeElement.closest('ion-content') as (HTMLElement & { scrollToTop?: (ms: number) => Promise<void> }) | null;
    void content?.scrollToTop?.(400);
  }
}
