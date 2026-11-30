import { Component, inject, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

/** Escolher uma de várias opções. A que estava errada apaga-se e não volta a poder escolher-se. */
@Component({
  selector: 'app-guide-choice-step',
  imports: [TranslocoPipe],
  template: `
    <ul class="options" role="radiogroup" [class.ok]="solved()" [class.shake]="shaking()" [attr.aria-label]="state().prompt">
      @for (option of state().payload.options ?? []; track option; let i = $index) {
        <li [style.--i]="i">
          <button type="button" role="radio" [class.on]="picked() === option" [class.out]="out().has(option)" [disabled]="out().has(option) || solved()" [attr.aria-checked]="picked() === option" (click)="pick(option)">
            <span class="name">{{ option }}</span>
          </button>
        </li>
      }
    </ul>
    <button class="go" type="button" [class.ready]="!!picked()" [disabled]="busy() || !picked() || solved()" (click)="send()">{{ 'guide.choiceSubmit' | transloco }}</button>
  `,
  styleUrl: './choice-step.component.scss',
})
export class GuideChoiceStep {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string>();
  readonly typed = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly picked = signal<string | null>(null);
  protected readonly out = signal<ReadonlySet<string>>(new Set());
  protected readonly shaking = signal(false);

  constructor() {
    // A escolhida estava errada: sai de cena.
    shakeWhenWrong(this.wrong, this.shaking, () => {
      const wrong = this.picked();
      if (wrong) this.out.update((set) => new Set([...set, wrong]));
      this.picked.set(null);
    });
  }

  protected pick(option: string): void {
    if (this.out().has(option) || this.solved()) return;
    this.picked.set(option);
    this.fx.select();
    this.fx.haptic('light');
    this.typed.emit();
  }

  protected send(): void {
    const picked = this.picked();
    if (picked) this.answer.emit(picked);
  }
}
