import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { AlertController, IonIcon, ModalController, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import {
  addOutline,
  bedOutline,
  chatbubblesOutline,
  closeOutline,
  createOutline,
  ellipseOutline,
  eyeOutline,
  mapOutline,
  navigateOutline,
  restaurantOutline,
  sparklesOutline,
  walkOutline,
} from 'ionicons/icons';
import { dayChoices, dayDate, costSummary, groupByDay, ItineraryCategory, ItineraryItem } from '../../../core/itinerary.logic';
import { ItineraryService } from '../../../core/itinerary.service';
import { LanguageService } from '../../../core/language.service';
import { formatCost, LOCALES, Trip } from '../../../core/trips.logic';
import { daysBetween } from './itinerary-days';
import { ItineraryItemModal } from './itinerary-item.modal';
import { ItineraryImportModal, ItineraryRequestModal } from './itinerary-modals';

const ICONS: Record<ItineraryCategory, string> = {
  see: 'eye-outline',
  eat: 'restaurant-outline',
  do: 'walk-outline',
  move: 'navigate-outline',
  rest: 'bed-outline',
  other: 'ellipse-outline',
};

/**
 * O roteiro da viagem: pede-se a um chat (o pedido compõe-se aqui) e cola-se a resposta, que passa a ser o roteiro.
 * Depois muda-se à mão (juntar, mudar, apagar, passar de dia) ou pede-se ao chat que o altere: a resposta fica como
 * proposta ao lado do roteiro até se escolher. Os custos estimados podem passar para o orçamento.
 */
@Component({
  selector: 'app-trip-itinerary',
  imports: [IonIcon, NgTemplateOutlet, TranslocoPipe],
  templateUrl: './trip-itinerary.component.html',
  styleUrl: './trip-itinerary.component.scss',
})
export class TripItineraryComponent {
  readonly trip = input.required<Trip>();

  private readonly itineraries = inject(ItineraryService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService).language;

  protected readonly loaded = this.itineraries.loaded;
  protected readonly draft = computed(() => this.itineraries.of(this.trip().id).draft);
  protected readonly accepted = computed(() => this.itineraries.of(this.trip().id).accepted);
  protected readonly draftDays = computed(() => groupByDay(this.draft()?.items ?? []));
  protected readonly acceptedDays = computed(() => groupByDay(this.accepted()?.items ?? []));
  protected readonly draftCost = computed(() => costSummary(this.draft()?.items ?? []));
  /** Quantos dias tem a proposta (para a comparar com o roteiro de agora). */
  protected readonly draftDayCount = computed(() => this.draftDays().length);
  /** O dia que um "Juntar atividade" no fim propõe: o a seguir ao último (ou o 1). */
  protected readonly nextDay = computed(() => {
    const days = this.choices();
    const last = this.acceptedDays().at(-1)?.day ?? 0;
    return Math.min(last + 1, days.at(-1) ?? 1) || 1;
  });
  /** Há um dia a seguir ao último do roteiro onde se pode juntar alguma coisa (ou o roteiro está vazio). */
  protected readonly canAddDay = computed(() => this.nextDay() > (this.acceptedDays().at(-1)?.day ?? 0));
  private readonly choices = computed(() => {
    const trip = this.trip();
    const known = trip.datesConfirmed && trip.datePrecision === 'day';
    return dayChoices(known ? daysBetween(trip.startDate, trip.endDate ?? trip.startDate) : null, this.accepted()?.items ?? []);
  });
  protected readonly cost = computed(() => costSummary(this.accepted()?.items ?? []));
  protected readonly budgetRows = computed(() => {
    const { byCategory } = this.cost();
    return (['food', 'activities', 'transport', 'other'] as const)
      .filter((category) => byCategory[category] !== undefined)
      .map((category) => ({ category, text: formatCost(byCategory[category] ?? 0, this.language()) }));
  });

  constructor() {
    addIcons({
      addOutline,
      bedOutline,
      chatbubblesOutline,
      closeOutline,
      createOutline,
      ellipseOutline,
      eyeOutline,
      mapOutline,
      navigateOutline,
      restaurantOutline,
      sparklesOutline,
      walkOutline,
    });
  }

  protected icon(category: ItineraryCategory): string {
    return ICONS[category];
  }

  protected money(value: number): string {
    return formatCost(value, this.language());
  }

  /** "sex., 5 dez." quando se sabe quando a viagem começa; senão, nada (fica só "Dia 2"). */
  protected dateOf(day: number): string | null {
    const trip = this.trip();
    const iso = trip.datesConfirmed && trip.datePrecision === 'day' ? dayDate(trip.startDate, day) : null;
    if (!iso) return null;
    const [year, month, number] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat(LOCALES[this.language()], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(year, month - 1, number)),
    );
  }

  protected time(item: ItineraryItem): string {
    return item.startTime ? (item.endTime ? `${item.startTime}–${item.endTime}` : item.startTime) : '';
  }

  /** Procura o sítio no mapa (abre fora da app, só quando se toca). */
  protected mapUrl(item: ItineraryItem): string | null {
    const query = [item.placeName, item.address].filter(Boolean).join(', ');
    return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} ${this.trip().place.name}`)}` : null;
  }

  /** Pede ao chat um roteiro novo ('new') ou alterações ao de agora ('changes'). */
  protected async request(mode: 'new' | 'changes' = 'new'): Promise<void> {
    const modal = await this.modals.create({ component: ItineraryRequestModal, componentProps: { tripId: this.trip().id, mode }, cssClass: 'ct-modal' });
    await modal.present();
    const { data } = await modal.onDidDismiss<{ next?: string }>();
    if (data?.next === 'import') await this.import();
  }

  protected async import(): Promise<void> {
    const modal = await this.modals.create({ component: ItineraryImportModal, componentProps: { tripId: this.trip().id }, cssClass: 'ct-modal' });
    await modal.present();
    const { data } = await modal.onDidDismiss<{ saved?: 'itinerary' | 'proposal'; skipped?: number }>();
    if (!data?.saved) return;
    const t = (key: string, params: Record<string, number> = {}) => this.transloco.translate(key, params);
    const message = t(data.saved === 'proposal' ? 'itinerary.savedProposal' : 'itinerary.savedItinerary');
    await this.toastText(data.skipped ? `${message} ${t('itinerary.skipped', { count: data.skipped })}` : message);
  }

  /** Começa um roteiro vazio, para o fazer à mão. */
  protected async startEmpty(): Promise<void> {
    await this.run(() => this.itineraries.createEmpty(this.trip().id));
    await this.addItem(1);
  }

  /** Junta uma atividade (num dia, ou no seguinte ao último). */
  protected async addItem(day?: number): Promise<void> {
    await this.openItem(null, day ?? this.nextDay());
  }

  protected async editItem(item: ItineraryItem, event?: Event): Promise<void> {
    // As ligações (mapa, mais informação) abrem-se sem abrir o formulário.
    if ((event?.target as HTMLElement | null)?.closest('a')) return;
    await this.openItem(item, item.day);
  }

  private async openItem(item: ItineraryItem | null, day: number): Promise<void> {
    const itinerary = this.accepted();
    if (!itinerary) return;
    const modal = await this.modals.create({
      component: ItineraryItemModal,
      componentProps: { itinerary, item, day, days: this.choices() },
      cssClass: 'ct-modal',
    });
    await modal.present();
  }

  /** A proposta passa a ser o roteiro. */
  protected async accept(): Promise<void> {
    const replace = !!this.accepted();
    const ok = replace ? await this.confirm('itinerary.replaceTitle', 'itinerary.replaceText', 'itinerary.useProposal') : true;
    if (!ok) return;
    await this.run(() => this.itineraries.accept(this.trip().id), replace ? 'itinerary.replaced' : 'itinerary.accepted');
  }

  protected async discard(): Promise<void> {
    if (await this.confirm('itinerary.discardTitle', 'itinerary.discardText', 'itinerary.discard')) {
      await this.run(() => this.itineraries.discardDraft(this.trip().id));
    }
  }

  protected async removeAccepted(): Promise<void> {
    if (await this.confirm('itinerary.removeTitle', 'itinerary.removeText', 'itinerary.remove')) {
      await this.run(() => this.itineraries.removeAccepted(this.trip().id), 'itinerary.removed');
    }
  }

  protected async useInBudget(): Promise<void> {
    if (await this.confirm('itinerary.budgetTitle', 'itinerary.budgetText', 'itinerary.useInBudget')) {
      await this.run(() => this.itineraries.useInBudget(this.trip().id), 'itinerary.budgetDone');
    }
  }

  private async run(action: () => Promise<void>, doneKey?: string): Promise<void> {
    try {
      await action();
      if (doneKey) await this.toast(doneKey);
    } catch {
      await this.toast('itinerary.errors.save');
    }
  }

  private async confirm(title: string, message: string, action: string): Promise<boolean> {
    const t = (key: string) => this.transloco.translate(key);
    return new Promise<boolean>(async (resolve) => {
      const alert = await this.alerts.create({
        header: t(title),
        message: t(message),
        buttons: [
          { text: t('itinerary.keep'), role: 'cancel', handler: () => resolve(false) },
          { text: t(action), role: 'destructive', handler: () => resolve(true) },
        ],
      });
      alert.onDidDismiss().then(() => resolve(false));
      await alert.present();
    });
  }

  private async toast(key: string, params: Record<string, number> = {}): Promise<void> {
    await this.toastText(this.transloco.translate(key, params));
  }

  private async toastText(message: string): Promise<void> {
    const toast = await this.toasts.create({ message, duration: 3000, position: 'bottom' });
    await toast.present();
  }
}
