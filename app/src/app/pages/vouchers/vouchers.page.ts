import { Component, computed, inject, signal } from '@angular/core';
import { AlertController, IonContent, IonIcon, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, chevronBackOutline, chevronDownOutline, createOutline, ticketOutline, trashOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';
import { activeVouchers, doneVouchers, expiresSoon, formatVoucherDate, isExpired, usesLeft, Voucher, VoucherStatus, VoucherTab } from '../../core/vouchers.logic';
import { VouchersService } from '../../core/vouchers.service';
import { TripFlowService } from '../../features/trips/trip-flow.service';
import { BackDirective } from '../../shared/back.directive';

/**
 * Os vales: "Para mim" (os que me deram, para pedir quando quiser) e "Que dei" (os que dei, para cumprir quando mos
 * pedirem). Um vale cumprido sai da lista e fica no histórico, lá em baixo.
 */
@Component({
  selector: 'app-vouchers',
  imports: [BackDirective, IonContent, IonIcon, TranslocoPipe],
  templateUrl: './vouchers.page.html',
  styleUrl: './vouchers.page.scss',
})
export class VouchersPage {
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly flow = inject(TripFlowService);
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService);
  private readonly profile = inject(ProfileService);
  protected readonly vouchers = inject(VouchersService);

  protected readonly tabs: readonly VoucherTab[] = ['mine', 'given'];
  protected readonly tab = signal<VoucherTab>('mine');
  protected readonly showHistory = signal(false);
  /** Os que acabaram de ser cumpridos saem com uma animação antes de desaparecerem. */
  protected readonly leaving = signal<ReadonlySet<string>>(new Set());
  private readonly today = todayIso();

  protected readonly me = computed(() => this.auth.userId());
  protected readonly shown = computed(() => activeVouchers(this.vouchers.items(), this.me(), this.tab()));
  protected readonly history = computed(() => doneVouchers(this.vouchers.items()));
  protected readonly counts = computed(() => ({
    mine: activeVouchers(this.vouchers.items(), this.me(), 'mine').length,
    given: activeVouchers(this.vouchers.items(), this.me(), 'given').length,
  }));

  constructor() {
    addIcons({ add, chevronBackOutline, chevronDownOutline, createOutline, ticketOutline, trashOutline });
  }

  protected add(): void {
    void this.flow.openVoucher(null);
  }

  protected edit(v: Voucher): void {
    void this.flow.openVoucher(v);
  }

  protected isMine(v: Voucher): boolean {
    return v.createdBy === this.me();
  }

  protected isForMe(v: Voucher): boolean {
    return v.forUser === this.me();
  }

  protected expired(v: Voucher): boolean {
    return isExpired(v, this.today);
  }

  protected soon(v: Voucher): boolean {
    return expiresSoon(v, this.today);
  }

  protected left(v: Voucher): number {
    return usesLeft(v);
  }

  /** As bolinhas de um vale de várias vezes: as usadas apagadas, as que faltam acesas. */
  protected dots(v: Voucher): boolean[] {
    return Array.from({ length: v.uses }, (_, index) => index < v.used);
  }

  protected date(iso: string): string {
    return formatVoucherDate(iso, this.language.language());
  }

  /** O primeiro nome de quem deu ou de quem recebe ("tu" quando sou eu). */
  protected nameOf(userId: string): string {
    if (userId === this.me()) return this.transloco.translate('vouchers.you');
    return this.profile.people().find((p) => p.id === userId)?.name ?? '';
  }

  protected async request(v: Voucher): Promise<void> {
    await this.setStatus(v, 'requested', 'vouchers.requested');
  }

  protected async cancelRequest(v: Voucher): Promise<void> {
    await this.setStatus(v, 'open', null);
  }

  protected async done(v: Voucher): Promise<void> {
    // Ainda faltam vezes: conta esta e o bilhete fica, com uma bolinha a menos.
    if (usesLeft(v) > 1) {
      try {
        await this.vouchers.setStatus(v.id, 'done');
        await this.toast('vouchers.usedToast', { left: usesLeft(v) - 1 });
      } catch {
        await this.toast('vouchers.errors.save');
      }
      return;
    }
    this.leaving.update((set) => new Set(set).add(v.id));
    // Deixa a animação de saída acabar antes de o tirar da lista.
    await new Promise((resolve) => setTimeout(resolve, 520));
    await this.setStatus(v, 'done', 'vouchers.doneToast');
    this.leaving.update((set) => {
      const next = new Set(set);
      next.delete(v.id);
      return next;
    });
  }

  private async setStatus(v: Voucher, status: VoucherStatus, toastKey: string | null): Promise<void> {
    try {
      await this.vouchers.setStatus(v.id, status);
      if (toastKey) await this.toast(toastKey);
    } catch {
      await this.toast('vouchers.errors.save');
    }
  }

  protected async confirmRemove(v: Voucher): Promise<void> {
    const t = (key: string) => this.transloco.translate(key);
    const alert = await this.alerts.create({
      header: t('vouchers.removeTitle'),
      message: t('vouchers.removeText'),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        { text: t('vouchers.remove'), role: 'destructive', handler: () => void this.remove(v) },
      ],
    });
    await alert.present();
  }

  private async remove(v: Voucher): Promise<void> {
    try {
      await this.vouchers.remove(v.id);
      await this.toast('vouchers.removed');
    } catch {
      await this.toast('vouchers.errors.remove');
    }
  }

  private async toast(key: string, params?: Record<string, unknown>): Promise<void> {
    const toast = await this.toasts.create({ message: this.transloco.translate(key, params), duration: 2200, position: 'top' });
    await toast.present();
  }
}
