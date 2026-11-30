import { Component, ElementRef, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronDownOutline, chevronUpOutline } from 'ionicons/icons';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

/** O cofre: rodas de dígitos que se rodam (tocar nas setas ou deslizar o dedo), e um cadeado que abre quando está certo. */
@Component({
  selector: 'app-guide-safe-step',
  imports: [IonIcon, TranslocoPipe],
  template: `
    <div class="safe" [class.open]="solved()" [class.shake]="shaking()">
      <svg class="lock" viewBox="-14 -16 92 104" aria-hidden="true">
        <path class="shackle" d="M17 34 V22 a15 15 0 0 1 30 0 V34" />
        <rect class="body" x="7" y="32" width="50" height="40" rx="10" />
        <circle class="hole" cx="32" cy="49" r="5" />
        <rect class="hole" x="30" y="51" width="4" height="11" rx="2" />
      </svg>
      <!-- O teclado numérico (do telemóvel) também preenche as rodas: tocar num número abre-o. -->
      <input #keys class="keys" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" autocomplete="off" [attr.maxlength]="digits().length" [value]="digits().join('')" (input)="typeDigits($event)" [attr.aria-label]="'guide.codeKeyboard' | transloco" />
      <div class="wheels">
        @for (digit of digits(); track $index; let i = $index) {
          <div class="wheel">
            <button type="button" class="nudge" (click)="turn(i, 1)" [disabled]="solved()" [attr.aria-label]="('guide.digitUp' | transloco) + ' ' + (i + 1)"><ion-icon name="chevron-up-outline" aria-hidden="true"></ion-icon></button>
            <div class="window" (pointerdown)="swipeStart($event)" (pointerup)="swipeEnd($event, i)" (pointercancel)="swipeY = null">
              <span class="ghost top">{{ (digit + 1) % 10 }}</span>
              @for (value of [digit]; track value) {
                <span class="digit" [class.from-below]="moves()[i] > 0" [class.from-above]="moves()[i] < 0">{{ value }}</span>
              }
              <span class="ghost bottom">{{ (digit + 9) % 10 }}</span>
            </div>
            <button type="button" class="nudge" (click)="turn(i, -1)" [disabled]="solved()" [attr.aria-label]="('guide.digitDown' | transloco) + ' ' + (i + 1)"><ion-icon name="chevron-down-outline" aria-hidden="true"></ion-icon></button>
          </div>
        }
      </div>
    </div>
    <button class="go" type="button" [disabled]="busy() || solved()" (click)="answer.emit(digits().join(''))">{{ 'guide.open' | transloco }}</button>
  `,
  styleUrl: './safe-step.component.scss',
})
export class GuideSafeStep implements OnInit {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string>();
  readonly typed = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly digits = signal<number[]>([]);
  /** Para que lado rodou cada roda da última vez (para a animação). */
  protected readonly moves = signal<number[]>([]);
  protected readonly shaking = signal(false);
  protected swipeY: number | null = null;
  private readonly keys = viewChild<ElementRef<HTMLInputElement>>('keys');

  constructor() {
    addIcons({ chevronDownOutline, chevronUpOutline });
    shakeWhenWrong(this.wrong, this.shaking);
  }

  ngOnInit(): void {
    const count = Math.min(8, Math.max(1, this.state().payload.digits ?? 4));
    this.digits.set(Array(count).fill(0));
    this.moves.set(Array(count).fill(0));
  }

  protected turn(index: number, by: number): void {
    if (this.solved()) return;
    this.digits.update((list) => list.map((digit, i) => (i === index ? (digit + by + 10) % 10 : digit)));
    this.moves.update((list) => list.map((move, i) => (i === index ? by : move)));
    this.fx.tick();
    this.fx.haptic('light');
    this.typed.emit();
  }

  /** O que se escreve no teclado numérico passa para as rodas (só dígitos, até ao tamanho do código). */
  protected typeDigits(event: Event): void {
    const input = event.target as HTMLInputElement;
    const typed = input.value.replace(/\D/g, '').slice(0, this.digits().length);
    this.digits.set(this.digits().map((_, index) => (typed[index] ? Number(typed[index]) : 0)));
    this.moves.set(this.moves().map(() => 0));
    input.value = this.digits().join('');
    this.fx.tick();
    this.typed.emit();
  }

  protected swipeStart(event: PointerEvent): void {
    this.swipeY = event.clientY;
  }

  /** Deslizar para cima sobe o número; para baixo, desce. */
  protected swipeEnd(event: PointerEvent, index: number): void {
    if (this.swipeY === null) return;
    const dy = event.clientY - this.swipeY;
    this.swipeY = null;
    // Um toque (sem deslizar) abre o teclado numérico.
    if (Math.abs(dy) < 16) {
      this.keys()?.nativeElement.focus();
      return;
    }
    const steps = Math.min(5, Math.max(1, Math.round(Math.abs(dy) / 40)));
    for (let step = 0; step < steps; step++) this.turn(index, dy < 0 ? 1 : -1);
  }
}
