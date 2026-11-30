import { AfterViewInit, Component, ElementRef, inject, Input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonFooter, IonIcon, ModalController } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline, trashOutline } from 'ionicons/icons';
import { cleanItemForm, ItemForm, Itinerary, ITINERARY_CATEGORIES, ItineraryItem, toItemForm } from '../../../core/itinerary.logic';
import { ItineraryService } from '../../../core/itinerary.service';

const EMPTY: Omit<ItemForm, 'day'> = {
  title: '',
  start: '',
  end: '',
  category: 'see',
  place: '',
  address: '',
  cost: '',
  description: '',
  booking: '',
  link: '',
  tip: '',
};

/** Juntar ou mudar uma atividade do roteiro: o dia (passar para outro dia é mudar aqui), a hora, o sítio, o custo… */
@Component({
  selector: 'app-itinerary-item-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  template: `
    <ion-content>
      <div class="sheet">
        <header class="head">
          <h1 class="ct-display title">{{ (item ? 'itinerary.item.editTitle' : 'itinerary.item.addTitle') | transloco }}</h1>
          <button class="ct-icon-btn" type="button" (click)="close()" [attr.aria-label]="'common.close' | transloco"><ion-icon name="close-outline" aria-hidden="true"></ion-icon></button>
        </header>
        <form id="item-form" (ngSubmit)="save()" novalidate>
          <section class="block">
            <label class="label" for="item-title">{{ 'itinerary.item.name' | transloco }}</label>
            <input #field id="item-title" name="title" type="text" maxlength="120" autocomplete="off" [placeholder]="'itinerary.item.namePlaceholder' | transloco" [(ngModel)]="form.title" (ngModelChange)="error.set(null)" />
          </section>

          <section class="block">
            <span class="label" id="item-kind">{{ 'itinerary.item.kind' | transloco }}</span>
            <div class="pills wrap" role="group" aria-labelledby="item-kind">
              @for (kind of kinds; track kind) {
                <button class="pill" type="button" [class.on]="form.category === kind" [attr.aria-pressed]="form.category === kind" (click)="form.category = kind">{{ 'itinerary.categories.' + kind | transloco }}</button>
              }
            </div>
          </section>

          <section class="block">
            <div class="row-3">
              <label class="field">
                <span class="field-label">{{ 'itinerary.item.day' | transloco }}</span>
                <select name="day" [ngModel]="form.day" (ngModelChange)="form.day = +$event">
                  @for (day of days; track day) {
                    <option [ngValue]="day">{{ 'itinerary.day' | transloco: { day } }}</option>
                  }
                </select>
              </label>
              <label class="field">
                <span class="field-label">{{ 'itinerary.item.start' | transloco }}</span>
                <input name="start" type="time" [(ngModel)]="form.start" (ngModelChange)="error.set(null)" />
              </label>
              <label class="field">
                <span class="field-label">{{ 'itinerary.item.end' | transloco }}</span>
                <input name="end" type="time" [(ngModel)]="form.end" (ngModelChange)="error.set(null)" />
              </label>
            </div>
            @if (item && form.day !== item.day) {
              <p class="hint">{{ 'itinerary.item.moving' | transloco: { from: item.day, to: form.day } }}</p>
            }
          </section>

          <section class="block">
            <div class="row-2">
              <label class="field">
                <span class="field-label">{{ 'itinerary.item.place' | transloco }}</span>
                <input name="place" type="text" maxlength="120" autocomplete="off" [(ngModel)]="form.place" />
              </label>
              <label class="field">
                <span class="field-label">{{ 'itinerary.item.cost' | transloco }}</span>
                <input name="cost" type="text" inputmode="decimal" autocomplete="off" placeholder="0" [(ngModel)]="form.cost" (ngModelChange)="error.set(null)" />
              </label>
            </div>
          </section>

          <section class="block">
            <label class="label" for="item-address">{{ 'itinerary.item.address' | transloco }} <em>({{ 'trip.form.optional' | transloco }})</em></label>
            <input id="item-address" name="address" type="text" maxlength="200" autocomplete="off" [(ngModel)]="form.address" />
          </section>

          <section class="block">
            <label class="label" for="item-description">{{ 'itinerary.item.description' | transloco }} <em>({{ 'trip.form.optional' | transloco }})</em></label>
            <textarea id="item-description" name="description" rows="3" maxlength="600" [(ngModel)]="form.description"></textarea>
          </section>

          @if (more()) {
            <section class="block">
              <label class="label" for="item-booking">{{ 'itinerary.item.booking' | transloco }} <em>({{ 'trip.form.optional' | transloco }})</em></label>
              <input id="item-booking" name="booking" type="text" maxlength="200" autocomplete="off" [placeholder]="'itinerary.item.bookingPlaceholder' | transloco" [(ngModel)]="form.booking" />
            </section>
            <section class="block">
              <label class="label" for="item-tip">{{ 'itinerary.item.tip' | transloco }} <em>({{ 'trip.form.optional' | transloco }})</em></label>
              <input id="item-tip" name="tip" type="text" maxlength="300" autocomplete="off" [(ngModel)]="form.tip" />
            </section>
            <section class="block">
              <label class="label" for="item-link">{{ 'wish.form.link' | transloco }} <em>({{ 'trip.form.optional' | transloco }})</em></label>
              <input id="item-link" name="link" type="url" inputmode="url" autocomplete="off" autocapitalize="none" placeholder="https://" [(ngModel)]="form.link" (ngModelChange)="error.set(null)" />
            </section>
          } @else {
            <button class="more" type="button" (click)="more.set(true)">{{ 'itinerary.item.more' | transloco }}</button>
          }

          @if (error(); as key) {<p class="error" role="alert">{{ key | transloco }}</p>}
          @if (item) {
            <button class="ct-btn ct-btn--ghost danger" type="button" (click)="remove()"><ion-icon name="trash-outline" aria-hidden="true"></ion-icon>{{ 'itinerary.item.remove' | transloco }}</button>
          }
        </form>
      </div>
    </ion-content>
    <ion-footer class="form-footer">
      <button class="ct-btn save" type="submit" form="item-form" [disabled]="saving()">{{ (saving() ? 'trip.form.saving' : 'plan.save') | transloco }}</button>
    </ion-footer>
  `,
  styleUrls: ['../plan/plan-forms.scss', './itinerary-item.modal.scss'],
})
export class ItineraryItemModal implements OnInit, AfterViewInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly itineraries = inject(ItineraryService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  @Input({ required: true }) itinerary!: Itinerary;
  /** A atividade a mudar; sem ela, junta-se uma nova. */
  @Input() item: ItineraryItem | null = null;
  /** O dia em que se junta (só para uma nova). */
  @Input() day = 1;
  /** Os dias que se podem escolher. */
  @Input() days: number[] = [1];

  protected readonly kinds = ITINERARY_CATEGORIES;
  protected form: ItemForm = { ...EMPTY, day: 1 };
  protected readonly more = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    addIcons({ closeOutline, trashOutline });
  }

  ngOnInit(): void {
    this.form = this.item ? toItemForm(this.item) : { ...EMPTY, day: this.day };
    if (!this.days.includes(this.form.day)) this.days = [...this.days, this.form.day].sort((a, b) => a - b);
    // Os detalhes que já têm alguma coisa aparecem logo.
    this.more.set(!!(this.form.booking || this.form.tip || this.form.link));
  }

  ngAfterViewInit(): void {
    if (!this.item) setTimeout(() => this.field()?.nativeElement.focus(), 450);
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected async save(): Promise<void> {
    const result = cleanItemForm(this.form);
    if (!result.ok) return this.error.set(result.error);
    this.saving.set(true);
    try {
      await this.itineraries.saveItem(this.itinerary, result.value, this.item?.id);
      await this.modalCtrl.dismiss({ saved: true });
    } catch {
      this.saving.set(false);
      this.error.set('itinerary.errors.save');
    }
  }

  protected async remove(): Promise<void> {
    if (!this.item) return;
    try {
      await this.itineraries.removeItem(this.item.id);
      await this.modalCtrl.dismiss({ removed: true });
    } catch {
      this.error.set('itinerary.errors.save');
    }
  }
}
