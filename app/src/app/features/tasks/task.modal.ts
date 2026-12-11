import { AfterViewInit, Component, computed, ElementRef, inject, Input, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertController, IonContent, IonFooter, IonIcon, ModalController, ToastController } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, checkmark, closeOutline, trashOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { todayIso } from '../../core/availability.logic';
import { LanguageService } from '../../core/language.service';
import { meetingSpan, upcomingMeetings } from '../../core/meetings.logic';
import { MeetingsService } from '../../core/meetings.service';
import { ProfileService } from '../../core/profile.service';
import {
  addStep,
  assigneesFor,
  changedFields,
  cleanTaskDetails,
  cleanTaskTitle,
  MAX_STEP_TEXT,
  MAX_TASK_DETAILS,
  MAX_TASK_TITLE,
  Task,
  TaskFields,
  TaskStatus,
  TaskStep,
  TASK_STATUSES,
  Who,
  WHO_OPTIONS,
  whoOf,
} from '../../core/tasks.logic';
import { TasksService } from '../../core/tasks.service';
import { formatTripDate, isDone, isUpcoming } from '../../core/trips.logic';
import { TripsService } from '../../core/trips.service';

/**
 * Uma tarefa: criar ou mudar. Numa que já existe, o estado e os passos guardam-se logo ao tocar; o resto, com "Guardar".
 */
@Component({
  selector: 'app-task-modal',
  imports: [IonContent, IonFooter, IonIcon, FormsModule, TranslocoPipe],
  templateUrl: './task.modal.html',
  styleUrl: './task.modal.scss',
})
export class TaskModal implements OnInit, AfterViewInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  private readonly trips = inject(TripsService);
  private readonly meetings = inject(MeetingsService);
  private readonly tasks = inject(TasksService);
  private readonly language = inject(LanguageService).language;

  /** A tarefa a mudar; sem ela, cria-se uma. */
  @Input() task: Task | null = null;
  /** Numa nova, a coluna de onde se abriu. */
  @Input() initialStatus: TaskStatus = 'todo';

  protected readonly statuses = TASK_STATUSES;
  protected readonly maxTitle = MAX_TASK_TITLE;
  protected readonly maxDetails = MAX_TASK_DETAILS;
  protected readonly maxStep = MAX_STEP_TEXT;

  private readonly titleField = viewChild<ElementRef<HTMLInputElement>>('titleField');
  protected title = '';
  protected details = '';
  protected dueDate = '';
  protected newStep = '';
  protected readonly status = signal<TaskStatus>('todo');
  protected readonly who = signal<Who>('none');
  protected readonly steps = signal<TaskStep[]>([]);
  /** 'trip:<id>', 'meeting:<id>' ou '' (sem ligação). */
  protected readonly link = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly partnerName = computed(() => this.profile.partner()?.name || this.transloco.translate('activity.theOther'));
  /** Sem a outra conta, não há a quem dar. */
  protected readonly whoOptions = computed(() => (this.profile.partner() ? WHO_OPTIONS : (['me', 'none'] as const)));

  /** O que vem aí, mais aquilo a que a tarefa já está ligada. */
  protected readonly tripOptions = computed(() => {
    const today = todayIso();
    const keep = this.task?.tripId;
    return this.trips
      .trips()
      .filter((trip) => (!isDone(trip) && isUpcoming(trip, today)) || trip.id === keep)
      .map((trip) => ({ value: `trip:${trip.id}`, label: `${trip.place.name} · ${formatTripDate(trip, this.language())}` }));
  });
  protected readonly meetingOptions = computed(() => {
    const upcoming = upcomingMeetings(this.meetings.items(), todayIso());
    const kept = this.meetings.items().filter((meeting) => meeting.id === this.task?.meetingId && !upcoming.includes(meeting));
    return [...kept, ...upcoming].map((meeting) => ({
      value: `meeting:${meeting.id}`,
      label: `${this.transloco.translate('meeting.at.' + meeting.place)} · ${formatTripDate(meetingSpan(meeting), this.language())}`,
    }));
  });

  constructor() {
    addIcons({ add, checkmark, closeOutline, trashOutline });
  }

  ngOnInit(): void {
    const task = this.task;
    if (!task) return this.status.set(this.initialStatus);
    this.title = task.title;
    this.details = task.details ?? '';
    this.dueDate = task.dueDate ?? '';
    this.status.set(task.status);
    this.who.set(whoOf(task.assignees, this.auth.userId()));
    this.steps.set(task.steps);
    this.link.set(task.tripId ? `trip:${task.tripId}` : task.meetingId ? `meeting:${task.meetingId}` : '');
  }

  ngAfterViewInit(): void {
    // Uma tarefa nova começa pelo título: abre o teclado depois de a animação de entrada acabar.
    if (!this.task) setTimeout(() => this.titleField()?.nativeElement.focus(), 450);
  }

  protected close(): void {
    void this.modalCtrl.dismiss();
  }

  protected whoLabel(option: Who): string {
    return option === 'partner' ? this.partnerName() : this.transloco.translate(`tasks.who.${option}`);
  }

  protected onLink(event: Event): void {
    this.link.set((event.target as HTMLSelectElement).value);
  }

  protected async setStatus(status: TaskStatus): Promise<void> {
    this.status.set(status);
    await this.saveNow({ status });
  }

  protected async toggleStep(index: number): Promise<void> {
    await this.setSteps(this.steps().map((step, i) => (i === index ? { ...step, done: !step.done } : step)));
  }

  protected async removeStep(index: number): Promise<void> {
    await this.setSteps(this.steps().filter((_, i) => i !== index));
  }

  protected async appendStep(event?: Event): Promise<void> {
    // O "Enter" no campo do passo junta o passo; não guarda a tarefa.
    event?.preventDefault();
    const next = addStep(this.steps(), this.newStep);
    this.newStep = '';
    if (next.length !== this.steps().length) await this.setSteps(next);
  }

  private async setSteps(steps: TaskStep[]): Promise<void> {
    this.steps.set(steps);
    await this.saveNow({ steps });
  }

  private async saveNow(changes: Partial<TaskFields>): Promise<void> {
    if (!this.task) return;
    this.error.set(null);
    try {
      await this.tasks.update(this.task.id, changes);
      this.task = { ...this.task, ...changes };
    } catch {
      this.error.set('tasks.errors.save');
    }
  }

  protected async save(): Promise<void> {
    const title = cleanTaskTitle(this.title);
    if (title === 'empty') return this.error.set('tasks.errors.empty');
    if (title === 'tooLong') return this.error.set('tasks.errors.tooLong');
    const details = cleanTaskDetails(this.details);
    if (details === 'tooLong') return this.error.set('tasks.errors.details');

    const me = this.auth.userId();
    if (!me) return this.error.set('tasks.errors.save');
    const [kind, id] = this.link().split(':');
    const fields: TaskFields = {
      title,
      details,
      status: this.status(),
      assignees: assigneesFor(this.who(), me, this.profile.partner()?.id ?? null),
      dueDate: this.dueDate || null,
      tripId: kind === 'trip' ? id : null,
      meetingId: kind === 'meeting' ? id : null,
      steps: addStep(this.steps(), this.newStep),
    };
    // Se não se mexeu em "quem", não se reordena a lista de pessoas.
    if (this.task && whoOf(this.task.assignees, me) === this.who()) fields.assignees = this.task.assignees;

    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.task) await this.tasks.update(this.task.id, changedFields(this.task, fields));
      else await this.tasks.add(fields);
    } catch {
      this.saving.set(false);
      return this.error.set('tasks.errors.save');
    }
    await this.modalCtrl.dismiss({ saved: true });
  }

  protected async confirmRemove(): Promise<void> {
    const task = this.task;
    if (!task) return;
    const t = (key: string) => this.transloco.translate(key);
    const alert = await this.alerts.create({
      header: t('tasks.removeTitle'),
      message: t('tasks.removeText'),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        { text: t('tasks.remove'), role: 'destructive', handler: () => void this.remove(task.id) },
      ],
    });
    await alert.present();
  }

  private async remove(id: string): Promise<void> {
    try {
      await this.tasks.remove(id);
    } catch {
      return this.error.set('tasks.errors.remove');
    }
    await this.modalCtrl.dismiss();
    const toast = await this.toasts.create({ message: this.transloco.translate('tasks.removed'), duration: 2000, position: 'top' });
    await toast.present();
  }
}
