import { Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonIcon, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, airplaneOutline, checkboxOutline, chevronBackOutline, heartOutline, listOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import { LanguageService } from '../../core/language.service';
import { MeetingsService } from '../../core/meetings.service';
import { ProfileService } from '../../core/profile.service';
import { columnTasks, dueState, matchesWho, stepsProgress, Task, TaskStatus, TASK_STATUSES, WhoFilter } from '../../core/tasks.logic';
import { TasksService } from '../../core/tasks.service';
import { LOCALES } from '../../core/trips.logic';
import { TripsService } from '../../core/trips.service';
import { AvatarComponent } from '../../features/profile/avatar.component';
import { TripFlowService } from '../../features/trips/trip-flow.service';
import { BackDirective } from '../../shared/back.directive';

interface CardView {
  task: Task;
  due: { text: string; tone: 'late' | 'soon' | 'plain' } | null;
  link: { icon: string; text: string } | null;
  steps: { done: number; total: number } | null;
}

/**
 * O quadro de tarefas: no telemóvel, um separador por estado; no computador, as colunas lado a lado, com arrastar.
 */
@Component({
  selector: 'app-tasks',
  imports: [BackDirective, IonContent, IonIcon, TranslocoPipe, AvatarComponent],
  templateUrl: './tasks.page.html',
  styleUrl: './tasks.page.scss',
})
export class TasksPage {
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly flow = inject(TripFlowService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  private readonly trips = inject(TripsService);
  private readonly meetings = inject(MeetingsService);
  private readonly language = inject(LanguageService).language;
  protected readonly tasks = inject(TasksService);

  protected readonly tab = signal<TaskStatus>('todo');
  protected readonly who = signal<WhoFilter>('all');
  /** A coluna por cima da qual se está a arrastar. */
  protected readonly over = signal<TaskStatus | null>(null);
  private dragged: string | null = null;

  protected readonly partnerName = computed(() => this.profile.partner()?.name ?? null);
  protected readonly filters = computed<readonly WhoFilter[]>(() => (this.partnerName() ? ['all', 'mine', 'partner'] : ['all', 'mine']));

  protected readonly columns = computed(() => {
    const shown = this.tasks.items().filter((task) => matchesWho(task, this.who(), this.auth.userId()));
    return TASK_STATUSES.map((status) => ({ status, cards: columnTasks(shown, status).map((task) => this.card(task)) }));
  });

  constructor() {
    addIcons({ add, airplaneOutline, checkboxOutline, chevronBackOutline, heartOutline, listOutline });
  }

  protected add(): void {
    void this.flow.openTask(null, this.tab() === 'done' ? 'todo' : this.tab());
  }

  protected open(task: Task): void {
    void this.flow.openTask(task);
  }

  protected dragStart(event: DragEvent, task: Task): void {
    this.dragged = task.id;
    // Alguns browsers só arrastam se houver alguma coisa nos dados.
    event.dataTransfer?.setData('text/plain', task.id);
  }

  protected dragOver(event: DragEvent, status: TaskStatus): void {
    if (!this.dragged) return;
    event.preventDefault();
    this.over.set(status);
  }

  protected async drop(event: DragEvent, status: TaskStatus): Promise<void> {
    event.preventDefault();
    const task = this.tasks.items().find((item) => item.id === this.dragged);
    this.dragEnd();
    if (!task || task.status === status) return;
    try {
      await this.tasks.update(task.id, { status });
    } catch {
      const toast = await this.toasts.create({ message: this.transloco.translate('tasks.errors.save'), duration: 2400, position: 'top' });
      await toast.present();
    }
  }

  protected dragEnd(): void {
    this.dragged = null;
    this.over.set(null);
  }

  private card(task: Task): CardView {
    return { task, due: this.due(task), link: this.linkOf(task), steps: stepsProgress(task.steps) };
  }

  private due(task: Task): CardView['due'] {
    const state = dueState(task, todayIso());
    if (!state || !task.dueDate) return null;
    if (state.kind === 'overdue') {
      return { tone: 'late', text: this.transloco.translate(state.days === 1 ? 'tasks.due.late_one' : 'tasks.due.late_other', { days: state.days }) };
    }
    if (state.kind === 'today' || state.kind === 'tomorrow') return { tone: 'soon', text: this.transloco.translate(`tasks.due.${state.kind}`) };
    return { tone: 'plain', text: this.shortDate(task.dueDate) };
  }

  private linkOf(task: Task): CardView['link'] {
    if (task.tripId) {
      const trip = this.trips.trips().find((item) => item.id === task.tripId);
      return trip ? { icon: 'airplane-outline', text: trip.place.name } : null;
    }
    const meeting = task.meetingId ? this.meetings.byId(task.meetingId) : null;
    return meeting ? { icon: 'heart-outline', text: `${this.transloco.translate('meeting.at.' + meeting.place)} · ${this.shortDate(meeting.startDate)}` } : null;
  }

  /** "18 dez": o dia e o mês abreviado (o formato curto do pt-PT daria "18/12"). */
  private shortDate(iso: string): string {
    const month = new Intl.DateTimeFormat(LOCALES[this.language()], { month: 'short' }).format(new Date(`${iso}T12:00:00`));
    return `${Number(iso.slice(8, 10))} ${month.replace('.', '')}`;
  }
}
