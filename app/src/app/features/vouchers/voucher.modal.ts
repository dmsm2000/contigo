import { Component, computed, inject, Input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonFooter, IonIcon, ModalController, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, closeOutline, remove } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import { ProfileService } from '../../core/profile.service';
import {
  cleanVoucherText,
  DEFAULT_VOUCHER_EMOJI,
  MAX_VOUCHER_DETAILS,
  MAX_VOUCHER_TITLE,
  MAX_VOUCHER_USES,
  Voucher,
  VOUCHER_EMOJIS,
} from '../../core/vouchers.logic';
import { VouchersService } from '../../core/vouchers.service';

/** Dar um vale novo (por defeito, ao outro) ou mudar um que deste. */
@Component({
  selector: 'app-voucher-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  templateUrl: './voucher.modal.html',
  styleUrl: './voucher.modal.scss',
})
export class VoucherModal implements OnInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly vouchers = inject(VouchersService);
  private readonly auth = inject(AuthService);
  protected readonly profile = inject(ProfileService);

  /** O vale a mudar; sem ele, dá-se um novo. */
  @Input() voucher: Voucher | null = null;

  protected readonly emojis = VOUCHER_EMOJIS;
  protected readonly maxTitle = MAX_VOUCHER_TITLE;
  protected readonly maxDetails = MAX_VOUCHER_DETAILS;
  protected readonly today = todayIso();
  protected readonly maxUses = MAX_VOUCHER_USES;
  /** Quantas vezes vale. Ao mudar um vale, nunca menos do que as vezes já usadas (nem menos de 1). */
  protected readonly uses = signal(1);
  protected readonly minUses = signal(1);

  protected title = '';
  protected details = '';
  protected validUntil = '';
  protected readonly emoji = signal(DEFAULT_VOUCHER_EMOJI);
  /** Para quem é: o outro (o normal) ou eu próprio (um vale que me prometeram e quero deixar escrito). */
  protected readonly forUser = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly me = computed(() => this.auth.userId());
  protected readonly partner = computed(() => this.profile.partner());

  constructor() {
    addIcons({ add, closeOutline, remove });
  }

  ngOnInit(): void {
    const v = this.voucher;
    if (v) {
      this.title = v.title;
      this.details = v.details ?? '';
      this.validUntil = v.validUntil ?? '';
      this.emoji.set(v.emoji);
      this.forUser.set(v.forUser);
      this.uses.set(v.uses);
      this.minUses.set(Math.max(1, v.used));
    } else {
      this.forUser.set(this.partner()?.id ?? null);
    }
  }

  protected changeUses(by: number): void {
    this.uses.update((n) => Math.min(MAX_VOUCHER_USES, Math.max(this.minUses(), n + by)));
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected async save(): Promise<void> {
    const title = cleanVoucherText(this.title, MAX_VOUCHER_TITLE);
    if (title === 'empty') return this.error.set('vouchers.form.errors.empty');
    if (title === 'tooLong') return this.error.set('vouchers.form.errors.tooLong');
    const details = this.details.trim() ? cleanVoucherText(this.details, MAX_VOUCHER_DETAILS) : null;
    if (details === 'tooLong') return this.error.set('vouchers.form.errors.detailsTooLong');
    const forUser = this.forUser();
    if (!forUser) return this.error.set('vouchers.form.errors.noPartner');

    this.saving.set(true);
    this.error.set(null);
    const input = {
      forUser,
      title,
      details: details === 'empty' ? null : details,
      emoji: this.emoji(),
      validUntil: this.validUntil || null,
      uses: this.uses(),
    };
    try {
      if (this.voucher) await this.vouchers.edit(this.voucher.id, input);
      else await this.vouchers.add(input);
    } catch {
      this.saving.set(false);
      return this.error.set('vouchers.form.errors.save');
    }
    await this.modalCtrl.dismiss({ saved: true });
    const toast = await this.toasts.create({
      message: this.transloco.translate(this.voucher ? 'vouchers.form.updated' : 'vouchers.form.saved'),
      duration: 2200,
      position: 'top',
    });
    await toast.present();
  }
}
