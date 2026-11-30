import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState, shuffleLetters } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

type Tile = { id: number; ch: string };

/**
 * A palavra: as letras que ela ganhou aparecem baralhadas e ela toca-as pela ordem para montar a palavra. Tocar numa
 * letra já posta devolve-a. Com todas no sítio, a palavra vai sozinha.
 */
@Component({
  selector: 'app-guide-word-step',
  template: `
    <div class="slots" [class.shake]="shaking()" [class.ok]="solved()">
      @for (slot of placed(); track $index; let i = $index) {
        <button type="button" class="slot" [class.filled]="slot !== null" [style.--i]="i" [disabled]="slot === null || solved() || busy()" (click)="unplace(i)" [attr.aria-label]="slot?.ch ?? '—'">{{ slot?.ch ?? '' }}</button>
      }
    </div>
    <div class="pool">
      @for (tile of tiles(); track tile.id; let i = $index) {
        <button type="button" class="tile" [class.used]="used().has(tile.id)" [style.--i]="i" [disabled]="used().has(tile.id) || solved() || busy()" (click)="place(tile)">{{ tile.ch }}</button>
      }
    </div>
  `,
  styleUrl: './word-step.component.scss',
})
export class GuideWordStep implements OnInit {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string>();
  readonly typed = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly tiles = computed(() => shuffleLetters(this.state().letters));
  protected readonly placed = signal<(Tile | null)[]>([]);
  protected readonly used = computed(() => new Set(this.placed().flatMap((tile) => (tile ? [tile.id] : []))));
  protected readonly shaking = signal(false);

  constructor() {
    // Errada: abana e as letras voltam todas para baixo.
    shakeWhenWrong(this.wrong, this.shaking, () => this.placed.set(this.placed().map(() => null)));
  }

  ngOnInit(): void {
    this.placed.set(this.state().letters.map(() => null));
  }

  protected place(tile: Tile): void {
    const list = [...this.placed()];
    const free = list.indexOf(null);
    if (free < 0) return;
    list[free] = tile;
    this.placed.set(list);
    this.fx.tick();
    this.fx.haptic('light');
    this.typed.emit();
    if (!list.includes(null)) setTimeout(() => this.answer.emit(list.map((item) => item?.ch ?? '').join('')), 380);
  }

  protected unplace(index: number): void {
    this.placed.update((list) => list.map((tile, i) => (i === index ? null : tile)));
    this.fx.tick();
    this.typed.emit();
  }
}
