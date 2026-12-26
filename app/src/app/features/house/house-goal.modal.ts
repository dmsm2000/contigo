import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonFooter, IonIcon, ModalController } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import { parseGoal } from '../../core/house.logic';
import { HouseService } from '../../core/house.service';

/** Quanto querem juntar para a casa. Vazio tira o objetivo. */
@Component({
  selector: 'app-house-goal-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  template: `
    <ion-content>
      <div class="sheet">
        <header class="head">
          <h1 class="ct-display title">{{ 'house.goal.title' | transloco }}</h1>
          <button class="ct-icon-btn" type="button" (click)="close()" [attr.aria-label]="'common.close' | transloco">
            <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
          </button>
        </header>
        <p class="hint intro">{{ 'house.goal.intro' | transloco }}</p>
        <form id="house-goal-form" (ngSubmit)="save()" novalidate>
          <section class="block">
            <label class="label" for="house-goal">{{ 'deposit.amount' | transloco }}</label>
            <input id="house-goal" name="goal" type="text" inputmode="decimal" autocomplete="off" placeholder="20.000" [(ngModel)]="amount" (ngModelChange)="error.set(null)" />
            <p class="hint">{{ 'house.goal.hint' | transloco }}</p>
          </section>
          @if (error(); as key) {
            <p class="error" role="alert">{{ key | transloco }}</p>
          }
        </form>
      </div>
    </ion-content>
    <ion-footer class="form-footer">
      <button class="ct-btn save" type="submit" form="house-goal-form" [disabled]="saving()">
        {{ (saving() ? 'trip.form.saving' : 'deposit.save') | transloco }}
      </button>
    </ion-footer>
  `,
  styleUrl: './house-form.scss',
})
export class HouseGoalModal implements OnInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly house = inject(HouseService);
  protected amount = '';
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    addIcons({ closeOutline });
  }

  ngOnInit(): void {
    const goal = this.house.goal();
    if (goal) this.amount = String(goal).replace('.', ',');
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected async save(): Promise<void> {
    const goal = parseGoal(this.amount);
    if (goal === 'invalid') {
      this.error.set('deposit.errors.amount');
      return;
    }
    this.saving.set(true);
    try {
      await this.house.setGoal(goal);
      await this.modalCtrl.dismiss({ saved: true });
    } catch {
      this.saving.set(false);
      this.error.set('deposit.errors.save');
    }
  }
}
