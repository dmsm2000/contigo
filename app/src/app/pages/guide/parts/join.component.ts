import { AfterViewInit, Component, ElementRef, inject, input, OnDestroy, output, viewChildren } from '@angular/core';
import { GuideFx } from '../../../core/guide-fx.service';

/** Quanto dura o momento todo (e o tempo até seguir sozinho). */
const TOTAL_MS = 5600;

/**
 * Juntar a palavra às letras do topo: o ecrã escurece, "CONTIGO" escreve-se no meio e as letras de "SEMPRE", que
 * estavam acesas no topo, saem de lá, descem e poisam por baixo dela. No fim, a frase toda brilha. Tocar passa à frente.
 */
@Component({
  selector: 'app-guide-join',
  template: `
    <div class="veil" (click)="finish()">
      <div class="halo" aria-hidden="true"></div>
      <p class="line top" role="status" [attr.aria-label]="top() + ' ' + bottom()">
        @for (c of topLetters(); track $index) {
          <span class="c" [style.--i]="$index" aria-hidden="true">{{ c }}</span>
        }
      </p>
      <p class="line bottom" aria-hidden="true">
        @for (c of bottomLetters(); track $index) {
          <span #slot class="slot">{{ c }}</span>
        }
      </p>
    </div>
  `,
  styleUrl: './join.component.scss',
})
export class GuideJoin implements AfterViewInit, OnDestroy {
  /** A parte que ela escreveu ("CONTIGO"). */
  readonly top = input.required<string>();
  /** As letras do topo ("SEMPRE"). */
  readonly bottom = input.required<string>();
  /** Onde estavam as letras no topo (uma por letra de `bottom`). */
  readonly from = input.required<DOMRect[]>();
  readonly done = output<void>();

  private readonly fx = inject(GuideFx);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly slots = viewChildren<ElementRef<HTMLElement>>('slot');
  private timers: ReturnType<typeof setTimeout>[] = [];
  private flyers: HTMLElement[] = [];
  private finished = false;

  protected topLetters = () => [...this.top()];
  protected bottomLetters = () => [...this.bottom()];

  ngAfterViewInit(): void {
    this.fx.sparkle();
    // "Contigo" escreve-se primeiro; depois as letras descem uma a uma.
    this.after(1500, () => this.fly());
    this.after(TOTAL_MS, () => this.finish());
  }

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
    this.flyers.forEach((flyer) => flyer.remove());
  }

  protected finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.timers.forEach(clearTimeout);
    this.done.emit();
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, ms));
  }

  /** Cada letra do topo é desenhada por cima do sítio onde vai poisar e anima-se desde onde estava. */
  private fly(): void {
    const slots = this.slots();
    const from = this.from();
    slots.forEach((slot, index) => {
      const target = slot.nativeElement.getBoundingClientRect();
      const source = from[index];
      if (!source) return;
      const flyer = document.createElement('span');
      flyer.textContent = slot.nativeElement.textContent;
      flyer.className = 'flyer';
      flyer.setAttribute('aria-hidden', 'true');
      flyer.style.cssText = `position:fixed;z-index:60;left:${target.left}px;top:${target.top}px;width:${target.width}px;height:${target.height}px;`;
      this.host.nativeElement.appendChild(flyer);
      this.flyers.push(flyer);
      const dx = source.left + source.width / 2 - (target.left + target.width / 2);
      const dy = source.top + source.height / 2 - (target.top + target.height / 2);
      // A letra do topo é mais pequena do que a que vai ficar: começa pequena e cresce a descer.
      const scale = Math.min(0.75, Math.max(0.3, source.height / Math.max(1, target.height)));
      const delay = index * 150;
      const animation = flyer.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 1, offset: 0 },
          { transform: `translate(${dx * 0.35}px, ${dy * 0.35 + 26}px) scale(${scale + 0.25})`, opacity: 1, offset: 0.55 },
          { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 1 },
        ],
        { duration: 1500, delay, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)', fill: 'both' },
      );
      // Poisa quando a animação acaba; o relógio é a rede de segurança (num ecrã em segundo plano as animações param).
      let landed = false;
      const land = () => {
        if (landed || this.finished) return;
        landed = true;
        slot.nativeElement.classList.add('landed');
        flyer.remove();
        this.fx.tick();
        if (index === slots.length - 1) this.celebrate();
      };
      animation.onfinish = land;
      this.after(delay + 1500 + 80, land);
    });
  }

  private celebrate(): void {
    this.host.nativeElement.classList.add('all');
    this.fx.sparkle();
    this.fx.haptic('success');
  }
}
