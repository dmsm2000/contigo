import { describe, expect, it } from 'vitest';
import {
  addStep,
  assigneesFor,
  changedFields,
  cleanTaskDetails,
  cleanTaskTitle,
  columnTasks,
  dueState,
  matchesWho,
  MAX_TASK_STEPS,
  MAX_TASK_TITLE,
  openForMe,
  stepsProgress,
  Task,
  toColumns,
  toTask,
  whoOf,
  dueChip,
  myOpenTasks,
} from './tasks.logic';

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  createdBy: 'eu',
  title: id,
  details: null,
  status: 'todo',
  assignees: [],
  dueDate: null,
  tripId: null,
  meetingId: null,
  steps: [],
  doneAt: null,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  updatedBy: null,
  ...extra,
});

describe('texto das tarefas', () => {
  it('o título fica numa linha e tem limite', () => {
    expect(cleanTaskTitle('  Comprar \n voos ')).toBe('Comprar voos');
    expect(cleanTaskTitle('   ')).toBe('empty');
    expect(cleanTaskTitle('a'.repeat(MAX_TASK_TITLE + 1))).toBe('tooLong');
  });

  it('sem detalhes é nulo', () => {
    expect(cleanTaskDetails(' \n ')).toBeNull();
    expect(cleanTaskDetails('a\n\n\n\nb')).toBe('a\n\nb');
  });

  it('os passos vazios não entram e há um máximo', () => {
    expect(addStep([], '  ver preços ')).toEqual([{ text: 'ver preços', done: false }]);
    expect(addStep([], '  ')).toEqual([]);
    const full = Array.from({ length: MAX_TASK_STEPS }, () => ({ text: 'x', done: false }));
    expect(addStep(full, 'mais um')).toHaveLength(MAX_TASK_STEPS);
    expect(stepsProgress([{ text: 'a', done: true }, { text: 'b', done: false }])).toEqual({ done: 1, total: 2 });
    expect(stepsProgress([])).toBeNull();
  });
});

describe('de quem é', () => {
  it('um, outro, os dois ou ninguém', () => {
    expect(whoOf(['eu'], 'eu')).toBe('me');
    expect(whoOf(['ela'], 'eu')).toBe('partner');
    expect(whoOf(['eu', 'ela'], 'eu')).toBe('both');
    expect(whoOf([], 'eu')).toBe('none');
    expect(assigneesFor('both', 'eu', 'ela')).toEqual(['eu', 'ela']);
    expect(assigneesFor('partner', 'eu', null)).toEqual([]);
  });

  it('as minhas incluem as dos dois, e as por decidir só aparecem em "todas"', () => {
    const both = task('a', { assignees: ['eu', 'ela'] });
    expect(matchesWho(both, 'mine', 'eu')).toBe(true);
    expect(matchesWho(both, 'partner', 'eu')).toBe(true);
    expect(matchesWho(task('b'), 'mine', 'eu')).toBe(false);
    expect(matchesWho(task('b'), 'all', 'eu')).toBe(true);
  });

  it('conta as minhas por fazer e em curso', () => {
    const tasks = [
      task('a', { assignees: ['eu'] }),
      task('b', { assignees: ['eu', 'ela'], status: 'doing' }),
      task('c', { assignees: ['eu'], status: 'done' }),
      task('d', { assignees: ['eu'], status: 'idea' }),
      task('e', { assignees: ['ela'] }),
    ];
    expect(openForMe(tasks, 'eu')).toBe(2);
  });
});

describe('colunas e prazos', () => {
  it('por prazo, com as sem prazo no fim', () => {
    const tasks = [task('sem'), task('longe', { dueDate: '2026-12-30' }), task('perto', { dueDate: '2026-12-12' }), task('feita', { status: 'done' })];
    expect(columnTasks(tasks, 'todo').map((t) => t.id)).toEqual(['perto', 'longe', 'sem']);
  });

  it('as feitas, a mais recente primeiro', () => {
    const tasks = [task('velha', { status: 'done', doneAt: '2026-12-01T00:00:00Z' }), task('nova', { status: 'done', doneAt: '2026-12-09T00:00:00Z' })];
    expect(columnTasks(tasks, 'done').map((t) => t.id)).toEqual(['nova', 'velha']);
  });

  it('atrasada, hoje, amanhã', () => {
    expect(dueState(task('a', { dueDate: '2026-12-09' }), '2026-12-11')).toEqual({ kind: 'overdue', days: 2 });
    expect(dueState(task('a', { dueDate: '2026-12-11' }), '2026-12-11')).toEqual({ kind: 'today' });
    expect(dueState(task('a', { dueDate: '2026-12-12' }), '2026-12-11')).toEqual({ kind: 'tomorrow' });
    expect(dueState(task('a', { dueDate: '2026-12-01', status: 'done' }), '2026-12-11')).toEqual({ kind: 'later' });
    expect(dueState(task('a'), '2026-12-11')).toBeNull();
  });
});

describe('guardar', () => {
  it('só escreve o que mudou, com os nomes das colunas', () => {
    const before = task('a', { assignees: ['eu'] });
    const changes = changedFields(before, { title: 'a', assignees: ['eu', 'ela'], dueDate: '2026-12-20' });
    expect(toColumns(changes)).toEqual({ assignees: ['eu', 'ela'], due_date: '2026-12-20' });
  });

  it('aguenta uma linha sem passos', () => {
    expect(toTask({ id: '1', created_by: null, title: 't', details: null, status: 'idea', assignees: [], due_date: null, trip_id: null, meeting_id: null, steps: null as never, done_at: null, created_at: '', updated_at: '', updated_by: null }).steps).toEqual([]);
  });
});

describe('o cartão do Início', () => {
  const task = (id: string, status: 'idea' | 'todo' | 'doing' | 'done', assignees: string[], dueDate: string | null) =>
    ({ id, status, assignees, dueDate, createdAt: '2026-12-01', updatedAt: '2026-12-01', doneAt: null }) as Parameters<typeof myOpenTasks>[0][number];

  it('as minhas e as dos dois, por fazer ou em curso, o prazo mais próximo primeiro', () => {
    const tasks = [
      task('sem-prazo', 'todo', ['eu'], null),
      task('depois', 'todo', ['eu', 'ela'], '2026-12-20'),
      task('antes', 'doing', ['eu'], '2026-12-12'),
      task('dela', 'todo', ['ela'], '2026-12-11'),
      task('ideia', 'idea', ['eu'], null),
      task('feita', 'done', ['eu'], null),
    ];
    expect(myOpenTasks(tasks, 'eu').map((t) => t.id)).toEqual(['antes', 'depois', 'sem-prazo']);
  });

  it('o prazo: atrasada, hoje, ou o dia', () => {
    const chip = (dueDate: string) => dueChip({ dueDate, status: 'todo' }, '2026-12-11', 'pt-PT');
    expect(chip('2026-12-09')).toEqual({ tone: 'late', key: 'tasks.due.late_other', days: 2 });
    expect(chip('2026-12-11')).toEqual({ tone: 'soon', key: 'tasks.due.today', days: 0 });
    expect(chip('2026-12-18')).toEqual({ tone: 'plain', text: '18 dez' });
  });
});

