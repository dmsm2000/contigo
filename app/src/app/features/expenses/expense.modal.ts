import { AfterViewInit, Component, computed, ElementRef, inject, Input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonFooter, IonIcon, ModalController, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { bedOutline, closeOutline, ellipsisHorizontal, restaurantOutline, ticketOutline, trainOutline } from 'ionicons/icons';
import { todayIso } from '../../core/availability.logic';
import { DrawService } from '../../core/draw.service';
import { cleanExpenseNote, EXPENSE_CATEGORIES, Expense, ExpenseCategory, parseAmount } from '../../core/expenses.logic';
import { ExpensesService, OfflineError } from '../../core/expenses.service';
import { LanguageService } from '../../core/language.service';
import { MeetingsService } from '../../core/meetings.service';
import { meetingSpan, upcomingMeetings } from '../../core/meetings.logic';
import { formatTripDate, isDone, isUpcoming } from '../../core/trips.logic';
import { TripsService } from '../../core/trips.service';

/** Registar uma despesa numa viagem ou num encontro. */
@Component({
  selector: 'app-expense-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  templateUrl: './expense.modal.html',
  styleUrl: './expense.modal.scss',
})
export class ExpenseModal implements OnInit, AfterViewInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly expenses = inject(ExpensesService);
  private readonly trips = inject(TripsService);
  private readonly meetings = inject(MeetingsService);
  private readonly draws = inject(DrawService);
  private readonly language = inject(LanguageService).language;

  /** A viagem já escolhida (quando se abre a partir de uma viagem). */
  @Input() tripId: string | null = null;
  /** O encontro já escolhido (quando se abre a partir de um encontro). */
  @Input() meetingId: string | null = null;
  /** Com uma despesa, o formulário abre preenchido para a corrigir (a viagem ou o encontro não mudam). */
  @Input() expense: Expense | null = null;

  protected readonly categories = EXPENSE_CATEGORIES;
  protected readonly categoryIcon: Record<ExpenseCategory, string> = {
    transport: 'train-outline',
    stay: 'bed-outline',
    food: 'restaurant-outline',
    activities: 'ticket-outline',
    other: 'ellipsis-horizontal',
  };
  private readonly amountField = viewChild<ElementRef<HTMLInputElement>>('amountField');
  /** O destino escolhido: 'trip:<id>' ou 'meeting:<id>'. */
  protected readonly chosenTarget = signal('');
  /** O destino que vem de fora (a despesa que se corrige, ou a viagem/encontro de onde se abriu): fica na lista mesmo que já tenha passado. */
  private readonly pinned = signal('');
  protected readonly category = signal<ExpenseCategory>('food');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected amount = '';
  protected note = '';
  protected spentOn = todayIso();
  protected readonly today = todayIso();

  /**
   * Só o que ainda vem aí ou está a decorrer: viagens e encontros que já passaram não aparecem. Exceção: aquele em que
   * a despesa já está (ao corrigi-la, ou ao abrir a partir da viagem), para o seletor mostrar sempre onde ela fica.
   */
  protected readonly tripOptions = computed(() => {
    const today = todayIso();
    const keep = this.pinned();
    return this.trips
      .trips()
      .filter((trip) => (!isDone(trip) && isUpcoming(trip, today)) || keep === `trip:${trip.id}`)
      .map((trip) => ({ value: `trip:${trip.id}`, label: `${trip.place.name} · ${formatTripDate(trip, this.language())}` }));
  });
  /** Os encontros que estão a decorrer ou vêm aí, o mais próximo primeiro: "Em Madrid · 14 de novembro de 2026". */
  protected readonly meetingOptions = computed(() => {
    const keep = this.pinned();
    const upcoming = upcomingMeetings(this.meetings.items(), todayIso());
    const kept = this.meetings.items().filter((meeting) => keep === `meeting:${meeting.id}` && !upcoming.includes(meeting));
    return [...kept, ...upcoming].map((meeting) => ({
      value: `meeting:${meeting.id}`,
      label: `${this.transloco.translate('meeting.at.' + meeting.place)} · ${formatTripDate(meetingSpan(meeting), this.language())}`,
    }));
  });
  protected readonly hasTargets = computed(() => this.tripOptions().length + this.meetingOptions().length > 0);

  constructor() {
    addIcons({ bedOutline, closeOutline, ellipsisHorizontal, restaurantOutline, ticketOutline, trainOutline });
  }

  ngOnInit(): void {
    const expense = this.expense;
    if (expense) {
      this.pinned.set(expense.meetingId ? `meeting:${expense.meetingId}` : `trip:${expense.tripId}`);
      this.chosenTarget.set(this.pinned());
      this.category.set(expense.category);
      this.amount = String(expense.amount).replace('.', ',');
      this.note = expense.note ?? '';
      this.spentOn = expense.spentOn;
      return;
    }
    if (this.tripId || this.meetingId) {
      this.pinned.set(this.tripId ? `trip:${this.tripId}` : `meeting:${this.meetingId}`);
      return this.chosenTarget.set(this.pinned());
    }
    // Por defeito, o encontro que está a decorrer, ou a viagem sorteada (é onde se gasta), ou a primeira que vem aí.
    const today = todayIso();
    const ongoing = this.meetings.items().find((meeting) => meeting.startDate <= today && today <= (meeting.endDate ?? meeting.startDate));
    const drawn = `trip:${this.draws.active()?.id}`;
    const trips = this.tripOptions();
    this.chosenTarget.set(
      ongoing ? `meeting:${ongoing.id}` : (trips.find((option) => option.value === drawn) ?? trips[0] ?? this.meetingOptions()[0])?.value ?? '',
    );
  }

  ngAfterViewInit(): void {
    // Uma despesa nova começa pelo valor: abre o teclado logo (depois de a animação de entrada acabar).
    if (!this.expense) setTimeout(() => this.amountField()?.nativeElement.focus(), 450);
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected onTarget(event: Event): void {
    this.chosenTarget.set((event.target as HTMLSelectElement).value);
  }

  /** O destino escolhido, já separado em viagem ou encontro (um dos dois fica nulo). */
  private target(): { tripId: string | null; meetingId: string | null } {
    const [kind, id] = this.chosenTarget().split(':');
    return kind === 'meeting' ? { tripId: null, meetingId: id } : { tripId: id, meetingId: null };
  }

  protected async save(): Promise<void> {
    if (!this.chosenTarget()) return this.error.set('expenses.form.errors.noTrip');
    const amount = parseAmount(this.amount);
    if (amount === 'invalid') return this.error.set('expenses.form.errors.amount');
    const note = cleanExpenseNote(this.note);
    if (note === 'tooLong') return this.error.set('expenses.form.errors.note');

    this.saving.set(true);
    this.error.set(null);
    let message = this.expense ? 'expenses.form.updated' : 'expenses.form.saved';
    try {
      const fields = { amount, category: this.category(), note, spentOn: this.spentOn || this.today };
      if (this.expense) await this.expenses.update(this.expense.id, fields);
      // Sem rede, a despesa nova fica guardada no telemóvel (e conta logo nos totais): diz-se, para não haver dúvida.
      else if ((await this.expenses.add({ ...this.target(), ...fields })) === 'queued') message = 'expenses.form.savedOffline';
    } catch (error) {
      this.saving.set(false);
      return this.error.set(error instanceof OfflineError ? 'expenses.form.errors.offline' : 'expenses.form.errors.save');
    }
    await this.modalCtrl.dismiss({ saved: true });
    const toast = await this.toasts.create({ message: this.transloco.translate(message), duration: message === 'expenses.form.savedOffline' ? 3600 : 2200, position: 'top' });
    await toast.present();
  }
}
