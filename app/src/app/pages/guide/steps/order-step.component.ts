import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronDownOutline, chevronUpOutline } from 'ionicons/icons';
import { GuideFx } from '../../../core/guide-fx.service';
import { GuideState, moveItem } from '../../../core/guide.logic';
import { shakeWhenWrong } from './shake';

/** Pôr os cartões pela ordem certa, com as setas. */
@Component({
  selector: 'app-guide-order-step',
  imports: [IonIcon, TranslocoPipe],
  template: `
    <ol class="cards" [class.ok]="solved()" [class.shake]="shaking()">
      @for (card of cards(); track card.id; let i = $index; let first = $first; let last = $last) {
        <li class="card" [style.--i]="i">
          <span class="n">{{ i + 1 }}</span>
          <span class="card-text">{{ card.text }}</span>
          <span class="card-move">
            <button type="button" [disabled]="first || solved()" (click)="move(i, -1)" [attr.aria-label]="'guide.moveUp' | transloco"><ion-icon name="chevron-up-outline" aria-hidden="true"></ion-icon></button>
            <button type="button" [disabled]="last || solved()" (click)="move(i, 1)" [attr.aria-label]="'guide.moveDown' | transloco"><ion-icon name="chevron-down-outline" aria-hidden="true"></ion-icon></button>
          </span>
        </li>
      }
    </ol>
    <button class="go" type="button" [disabled]="busy() || solved()" (click)="answer.emit(ids())">{{ 'guide.confirm' | transloco }}</button>
  `,
  styleUrl: './order-step.component.scss',
})
export class GuideOrderStep implements OnInit {
  readonly state = input.required<GuideState>();
  readonly busy = input(false);
  readonly wrong = input(0);
  readonly solved = input(false);
  readonly answer = output<string[]>();
  readonly typed = output<void>();

  private readonly fx = inject(GuideFx);
  protected readonly cards = signal<{ id: string; text: string }[]>([]);
  protected readonly shaking = signal(false);

  constructor() {
    addIcons({ chevronDownOutline, chevronUpOutline });
    shakeWhenWrong(this.wrong, this.shaking);
  }

  ngOnInit(): void {
    this.cards.set([...(this.state().payload.cards ?? [])]);
  }

  protected ids(): string[] {
    return this.cards().map((card) => card.id);
  }

  protected move(index: number, by: number): void {
    this.cards.update((list) => moveItem(list, index, index + by));
    this.fx.tick();
    this.fx.haptic('light');
    this.typed.emit();
  }
}
