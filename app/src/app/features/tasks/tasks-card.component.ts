import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { checkboxOutline, chevronForwardOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import { LanguageService } from '../../core/language.service';
import { dueChip, myOpenTasks, Task } from '../../core/tasks.logic';
import { TasksService } from '../../core/tasks.service';
import { LOCALES } from '../../core/trips.logic';
import { TripFlowService } from '../trips/trip-flow.service';

/** Quantas tarefas cabem no cartão; as outras ficam no quadro. */
const SHOWN = 3;

/** O cartão "As tuas tarefas" no Início: o que está por fazer ou em curso e é meu (ou dos dois). Sem nada, não aparece. */
@Component({
  selector: 'app-tasks-card',
  imports: [IonIcon, RouterLink, TranslocoPipe],
  templateUrl: './tasks-card.component.html',
  styleUrl: './tasks-card.component.scss',
})
export class TasksCardComponent {
  private readonly auth = inject(AuthService);
  private readonly tasks = inject(TasksService);
  private readonly flow = inject(TripFlowService);
  private readonly language = inject(LanguageService).language;

  private readonly mine = computed(() => myOpenTasks(this.tasks.items(), this.auth.userId()));
  protected readonly rows = computed(() => {
    const today = todayIso();
    const locale = LOCALES[this.language()];
    return this.mine()
      .slice(0, SHOWN)
      .map((task) => ({ task, due: dueChip(task, today, locale) }));
  });
  protected readonly more = computed(() => Math.max(0, this.mine().length - SHOWN));

  constructor() {
    addIcons({ checkboxOutline, chevronForwardOutline });
  }

  protected open(task: Task): void {
    void this.flow.openTask(task);
  }
}
