import { AfterViewInit, Component, ElementRef, inject, Input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertController, IonContent, IonFooter, IonIcon, ModalController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeOutline, trashOutline } from 'ionicons/icons';
import { todayIso } from '../../core/availability.logic';
import { checkHouseMove, HOUSE_NOTE_MAX } from '../../core/house.logic';
import { HouseService } from '../../core/house.service';

/** Pôr dinheiro no Coqueiro, tirar, ou corrigir um movimento. */
@Component({
  selector: 'app-house-move-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  templateUrl: './house-move.modal.html',
  styleUrl: './house-form.scss',
})
export class HouseMoveModal implements OnInit, AfterViewInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly transloco = inject(TranslocoService);
  private readonly house = inject(HouseService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  /** O movimento a corrigir; sem id, é um novo. */
  @Input() moveId: string | null = null;

  protected readonly today = todayIso();
  protected readonly noteMax = HOUSE_NOTE_MAX;
  protected readonly kind = signal<'in' | 'out'>('in');
  protected amount = '';
  protected day = this.today;
  protected note = '';
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    addIcons({ closeOutline, trashOutline });
  }

  ngOnInit(): void {
    const existing = this.moveId ? this.house.byId(this.moveId) : null;
    if (!existing) return;
    this.kind.set(existing.amount < 0 ? 'out' : 'in');
    this.amount = String(Math.abs(existing.amount)).replace('.', ',');
    this.day = existing.madeOn;
    this.note = existing.note ?? '';
  }

  ngAfterViewInit(): void {
    if (!this.moveId) setTimeout(() => this.field()?.nativeElement.focus(), 450);
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected pick(kind: 'in' | 'out'): void {
    this.kind.set(kind);
    this.error.set(null);
  }

  protected async save(): Promise<void> {
    const before = this.moveId ? (this.house.byId(this.moveId)?.amount ?? 0) : 0;
    const check = checkHouseMove(this.kind(), this.amount, this.day, this.today, this.house.total() - before);
    if (!check.ok) {
      this.error.set(check.error === 'balance' ? 'house.form.balance' : `deposit.errors.${check.error}`);
      return;
    }
    const input = { amount: check.amount, madeOn: this.day, note: this.note.trim() || null };
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.moveId) await this.house.update(this.moveId, input);
      else await this.house.add(input);
      await this.modalCtrl.dismiss({ saved: true });
    } catch {
      this.saving.set(false);
      this.error.set('deposit.errors.save');
    }
  }

  protected async confirmDelete(): Promise<void> {
    const id = this.moveId;
    if (!id) return;
    const t = (key: string) => this.transloco.translate(key);
    const alert = await this.alerts.create({
      header: t('house.form.deleteTitle'),
      message: t('house.form.deleteText'),
      buttons: [
        { text: t('deposit.keep'), role: 'cancel' },
        {
          text: t('house.form.delete'),
          role: 'destructive',
          handler: () => {
            void this.house.remove(id).then(
              () => this.modalCtrl.dismiss({ removed: true }),
              () => this.error.set('deposit.errors.save'),
            );
          },
        },
      ],
    });
    await alert.present();
  }
}
