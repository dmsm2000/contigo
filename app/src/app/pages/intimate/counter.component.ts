import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, flame, remove, trophy } from 'ionicons/icons';
import { todayIso } from '../../core/availability.logic';
import { beatsRecord, logStats } from '../../core/intimate-log.logic';
import { IntimateService } from '../../core/intimate.service';
import { LanguageService } from '../../core/language.service';
import { LOCALES } from '../../core/trips.logic';

/** O contador do Quarto: quantas vezes hoje (das 00:00 às 23:59), com + e −, e o recorde. */
@Component({
  selector: 'app-room-counter',
  imports: [IonIcon, TranslocoPipe],
  templateUrl: './counter.component.html',
  styleUrl: './counter.component.scss',
})
export class RoomCounterComponent {
  private readonly intimate = inject(IntimateService);
  private readonly language = inject(LanguageService).language;

  /** Hoje: vê-se outra vez a cada minuto, para a meia-noite virar o dia mesmo com o ecrã aberto. */
  protected readonly today = signal(todayIso());
  protected readonly celebrate = signal(false);
  protected readonly bump = signal(0);
  protected readonly failed = signal(false);

  protected readonly stats = computed(() => logStats(this.intimate.log(), this.today()));
  protected readonly isRecordToday = computed(() => this.stats().record?.day === this.today());
  protected readonly recordDate = computed(() => {
    const record = this.stats().record;
    if (!record) return '';
    return new Intl.DateTimeFormat(LOCALES[this.language()], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${record.day}T12:00:00`));
  });

  constructor() {
    addIcons({ add, flame, remove, trophy });
    const tick = setInterval(() => this.today.set(todayIso()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
  }

  protected async change(delta: 1 | -1): Promise<void> {
    // O dia é o de agora (não o de quando se abriu o ecrã).
    const day = todayIso();
    this.today.set(day);
    this.failed.set(false);
    const before = this.stats().record;
    if (delta === -1 && this.stats().day === 0) return;
    this.bump.update((n) => n + 1);
    const done = this.intimate.addTimes(day, delta);
    if (delta === 1 && beatsRecord(before, logStats(this.intimate.log(), day).record)) {
      this.celebrate.set(true);
      navigator.vibrate?.([40, 60, 40, 60, 120]);
      setTimeout(() => this.celebrate.set(false), 2600);
    } else if (delta === 1) {
      navigator.vibrate?.(20);
    }
    await done.catch(() => this.failed.set(true));
  }
}
