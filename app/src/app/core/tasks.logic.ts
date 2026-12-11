// Lógica pura das tarefas (o quadro dos dois): sem Angular nem rede, para se testar facilmente.

/** idea: uma ideia · todo: por fazer · doing: em curso · done: feita. */
export type TaskStatus = 'idea' | 'todo' | 'doing' | 'done';

/** Pela ordem das colunas do quadro. */
export const TASK_STATUSES: readonly TaskStatus[] = ['idea', 'todo', 'doing', 'done'];

export const MAX_TASK_TITLE = 120;
export const MAX_TASK_DETAILS = 1000;
export const MAX_TASK_STEPS = 30;
export const MAX_STEP_TEXT = 120;

export interface TaskStep {
  text: string;
  done: boolean;
}

export interface TaskRow {
  id: string;
  created_by: string | null;
  title: string;
  details: string | null;
  status: TaskStatus;
  assignees: string[];
  due_date: string | null;
  trip_id: string | null;
  meeting_id: string | null;
  steps: TaskStep[];
  done_at: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
}

export interface Task {
  id: string;
  createdBy: string | null;
  title: string;
  details: string | null;
  status: TaskStatus;
  /** Vazio = por decidir, um = essa pessoa, dois = os dois. */
  assignees: string[];
  dueDate: string | null;
  tripId: string | null;
  meetingId: string | null;
  steps: TaskStep[];
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

/** O que se escolhe ao criar ou mudar uma tarefa. */
export type TaskFields = Pick<Task, 'title' | 'details' | 'status' | 'assignees' | 'dueDate' | 'tripId' | 'meetingId' | 'steps'>;

const COLUMN_OF: Record<keyof TaskFields, string> = {
  title: 'title',
  details: 'details',
  status: 'status',
  assignees: 'assignees',
  dueDate: 'due_date',
  tripId: 'trip_id',
  meetingId: 'meeting_id',
  steps: 'steps',
};

export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    createdBy: row.created_by,
    title: row.title,
    details: row.details,
    status: row.status,
    assignees: row.assignees ?? [],
    dueDate: row.due_date,
    tripId: row.trip_id,
    meetingId: row.meeting_id,
    steps: Array.isArray(row.steps) ? row.steps : [],
    doneAt: row.done_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

/** Só os campos dados, com os nomes das colunas. */
export function toColumns(fields: Partial<TaskFields>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [COLUMN_OF[key as keyof TaskFields], value]));
}

/** Os campos que mudaram: ao guardar não se escreve por cima do que o outro mudou entretanto. */
export function changedFields(before: TaskFields, after: Partial<TaskFields>): Partial<TaskFields> {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => JSON.stringify(before[key as keyof TaskFields]) !== JSON.stringify(value)),
  ) as Partial<TaskFields>;
}

export function cleanTaskTitle(input: string): string | 'empty' | 'tooLong' {
  const title = input.replace(/\s+/g, ' ').trim();
  if (!title) return 'empty';
  return title.length > MAX_TASK_TITLE ? 'tooLong' : title;
}

export function cleanTaskDetails(input: string): string | null | 'tooLong' {
  const details = input.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!details) return null;
  return details.length > MAX_TASK_DETAILS ? 'tooLong' : details;
}

/** Junta um passo (aparado); vazio ou com a lista cheia, fica tudo como estava. */
export function addStep(steps: readonly TaskStep[], input: string): TaskStep[] {
  const text = input.replace(/\s+/g, ' ').trim().slice(0, MAX_STEP_TEXT);
  return !text || steps.length >= MAX_TASK_STEPS ? [...steps] : [...steps, { text, done: false }];
}

export function stepsProgress(steps: readonly TaskStep[]): { done: number; total: number } | null {
  return steps.length ? { done: steps.filter((step) => step.done).length, total: steps.length } : null;
}

export type Who = 'me' | 'partner' | 'both' | 'none';
export const WHO_OPTIONS: readonly Who[] = ['me', 'partner', 'both', 'none'];

export function whoOf(assignees: readonly string[], me: string | null): Who {
  const mine = me !== null && assignees.includes(me);
  const theirs = assignees.some((id) => id !== me);
  return mine && theirs ? 'both' : mine ? 'me' : theirs ? 'partner' : 'none';
}

export function assigneesFor(who: Who, me: string, partner: string | null): string[] {
  const other = partner ? [partner] : [];
  return who === 'me' ? [me] : who === 'partner' ? other : who === 'both' ? [me, ...other] : [];
}

export type WhoFilter = 'all' | 'mine' | 'partner';

/** "Minhas" inclui as dos dois; o mesmo para as do outro. */
export function matchesWho(task: Pick<Task, 'assignees'>, filter: WhoFilter, me: string | null): boolean {
  if (filter === 'all') return true;
  const who = whoOf(task.assignees, me);
  return who === 'both' || who === (filter === 'mine' ? 'me' : 'partner');
}

/** Uma coluna do quadro: o que tem prazo mais próximo primeiro; nas feitas, a que se acabou há menos tempo. */
export function columnTasks(tasks: readonly Task[], status: TaskStatus): Task[] {
  const column = tasks.filter((task) => task.status === status);
  if (status === 'done') return column.sort((a, b) => (b.doneAt ?? b.updatedAt).localeCompare(a.doneAt ?? a.updatedAt));
  return column.sort(
    (a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || b.createdAt.localeCompare(a.createdAt),
  );
}

export type DueState = { kind: 'overdue'; days: number } | { kind: 'today' | 'tomorrow' | 'later' };

/** Como está o prazo (dias "AAAA-MM-DD"); uma tarefa feita já não tem pressa. */
export function dueState(task: Pick<Task, 'dueDate' | 'status'>, today: string): DueState | null {
  if (!task.dueDate) return null;
  if (task.status === 'done') return { kind: 'later' };
  const days = Math.round((Date.parse(task.dueDate) - Date.parse(today)) / 86_400_000);
  if (days < 0) return { kind: 'overdue', days: -days };
  return { kind: days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'later' };
}

/** As minhas que pedem ação (por fazer ou em curso), a de prazo mais próximo primeiro. */
export function myOpenTasks(tasks: readonly Task[], me: string | null): Task[] {
  const mine = tasks.filter((task) => matchesWho(task, 'mine', me));
  return [...columnTasks(mine, 'doing'), ...columnTasks(mine, 'todo')].sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
}

export function openForMe(tasks: readonly Task[], me: string | null): number {
  return myOpenTasks(tasks, me).length;
}

/** "18 dez": o dia e o mês abreviado (o formato curto do pt-PT daria "18/12"). */
export function shortDay(iso: string, locale: string): string {
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(`${iso}T12:00:00`));
  return `${Number(iso.slice(8, 10))} ${month.replace('.', '')}`;
}

/** A etiqueta do prazo: uma frase traduzida ("Hoje", "Atrasada 2 dias") ou, mais à frente, o próprio dia. */
export type DueChip =
  | { tone: 'late' | 'soon'; key: string; days: number }
  | { tone: 'plain'; text: string };

export function dueChip(task: Pick<Task, 'dueDate' | 'status'>, today: string, locale: string): DueChip | null {
  const state = dueState(task, today);
  if (!state || !task.dueDate) return null;
  if (state.kind === 'overdue') return { tone: 'late', key: state.days === 1 ? 'tasks.due.late_one' : 'tasks.due.late_other', days: state.days };
  if (state.kind === 'today' || state.kind === 'tomorrow') return { tone: 'soon', key: `tasks.due.${state.kind}`, days: 0 };
  return { tone: 'plain', text: shortDay(task.dueDate, locale) };
}
