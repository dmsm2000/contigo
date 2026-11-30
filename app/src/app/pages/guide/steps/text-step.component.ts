import { Component, computed, ElementRef, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuidePuzzleService } from '../../../core/guide-puzzle.service';
import { blurFor, GuideState } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

/** Resposta escrita (e a foto que fica nítida a cada erro, se o passo a tiver). */
@Component({
  selector: 'app-guide-text-step',
  imports: [FormsModule, TranslocoPipe],
  template: `
    @if (state().kind === 'photo' && photoUrl(); as url) {
      <div class="photo"><img [src]="url" alt="" [style.filter]="'blur(' + blur() + 'px)'" /></div>
    }
    <form class="form" (ngSubmit)="send()" [class.shake]="shaking()" [class.ok]="solved()">
      <label class="field">
        <input #field name="answer" type="text" [attr.inputmode]="keyboard()" [attr.pattern]="keyboard() === 'numeric' ? '[0-9]*' : null" enterkeyhint="go" autocomplete="off" [attr.autocapitalize]="keyboard() === 'text' ? 'sentences' : 'none'" autocorrect="off" spellcheck="false" [placeholder]="'guide.answerPlaceholder' | transloco" [(ngModel)]="value" (ngModelChange)="typed.emit()" [readonly]="solved()" />
        <span class="line" aria-hidden="true"></span>
      </label>
      <button class="go" type="submit" [disabled]="busy() || !value.trim() || solved()">{{ 'guide.confirm' | transloco }}</button>
    </form>
  `,
  styleUrl: './text-step.component.scss',
})
export class GuideTextStep implements OnInit {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string>();
  readonly typed = output<void>();

  private readonly puzzle = inject(GuidePuzzleService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  protected value = '';
  protected readonly shaking = signal(false);
  protected readonly photoUrl = signal<string | null>(null);
  protected readonly blur = computed(() => blurFor(this.state().fails));
  /** O teclado que acompanha a resposta: números para números, texto para o resto. */
  protected readonly keyboard = computed(() => this.state().payload.keyboard ?? 'text');

  constructor() {
    shakeWhenWrong(this.wrong, this.shaking, () => this.field()?.nativeElement.select());
  }

  ngOnInit(): void {
    const image = this.state().payload.image;
    if (this.state().kind === 'photo' && image) void this.puzzle.imageUrl(image).then((url) => this.photoUrl.set(url));
  }

  protected send(): void {
    if (this.value.trim()) this.answer.emit(this.value);
  }
}
