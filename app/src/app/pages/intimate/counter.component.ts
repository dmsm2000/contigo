import { Component, computed, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, calendarOutline, chevronBackOutline, chevronForwardOutline, remove, trophy } from 'ionicons/icons';
import { todayIso } from '../../core/availability.logic';
import { beatsRecord, logStats, monthGrid, shiftMonth } from '../../core/intimate-log.logic';
import { IntimateService } from '../../core/intimate.service';
import { LanguageService } from '../../core/language.service';
import { LOCALES } from '../../core/trips.logic';

const WEEKDAYS = { pt: 'STQQSSD', es: 'LMXJVSD', en: 'MTWTFSS' } as const;

/** O contador do Quarto: quantas vezes num dia (hoje, ou outro escolhido no mês), o mês, o ano, o total e o recorde. */
@Component({
  selector: 'app-room-counter',
  imports: [IonIcon, TranslocoPipe],
  templateUrl: './counter.component.html',
  styleUrl: './counter.component.scss',
})
export class RoomCounterComponent {
  private readonly intimate = inject(IntimateService);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService).language;

  protected readonly today = signal(todayIso());
  protected readonly day = signal(todayIso());
  protected readonly showMonth = signal(false);
  /** O mês que se vê no calendário. */
  protected readonly monthOf = signal(todayIso());
  protected readonly celebrate = signal(false);
  protected readonly bump = signal(0);
  protected readonly failed = signal(false);

  protected readonly stats = computed(() => logStats(this.intimate.log(), this.day()));
  protected readonly grid = computed(() => monthGrid(this.intimate.log(), this.monthOf(), this.today()));
  protected readonly weekdays = computed(() => WEEKDAYS[this.language()].split(''));
  protected readonly isToday = computed(() => this.day() === this.today());
  protected readonly canNextMonth = computed(() => this.monthOf().slice(0, 7) < this.today().slice(0, 7));

  protected readonly dayLabel = computed(() => (this.isToday() ? this.transloco.translate('intimate.counter.today') : this.format(this.day(), { weekday: 'long', day: 'numeric', month: 'long' })));
  protected readonly monthLabel = computed(() => this.format(this.monthOf(), { month: 'long', year: 'numeric' }));
  protected readonly recordDate = computed(() => {
    const record = this.stats().record;
    return record ? this.format(record.day, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  });
  protected readonly year = computed(() => this.day().slice(0, 4));

  constructor() {
    addIcons({ add, calendarOutline, chevronBackOutline, chevronForwardOutline, remove, trophy });
  }

  protected async change(delta: 1 | -1): Promise<void> {
    this.failed.set(false);
    const before = this.stats().record;
    if (delta === -1 && this.stats().day === 0) return;
    this.bump.update((n) => n + 1);
    const done = this.intimate.addTimes(this.day(), delta);
    if (delta === 1 && beatsRecord(before, logStats(this.intimate.log(), this.day()).record)) {
      this.celebrate.set(true);
      navigator.vibrate?.([40, 60, 40, 60, 120]);
      setTimeout(() => this.celebrate.set(false), 2600);
    } else if (delta === 1) {
      navigator.vibrate?.(20);
    }
    await done.catch(() => this.failed.set(true));
  }

  protected pick(day: string, future: boolean): void {
    if (!day || future) return;
    this.day.set(day);
  }

  protected backToToday(): void {
    this.today.set(todayIso());
    this.day.set(this.today());
    this.monthOf.set(this.today());
  }

  protected moveMonth(months: number): void {
    this.monthOf.update((day) => shiftMonth(day, months));
  }

  protected heat(times: number): number {
    return Math.min(4, times);
  }

  private format(iso: string, options: Intl.DateTimeFormatOptions): string {
    const text = new Intl.DateTimeFormat(LOCALES[this.language()], options).format(new Date(`${iso}T12:00:00`));
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}
