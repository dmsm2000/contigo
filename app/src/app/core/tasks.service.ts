import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
import { openForMe, Task, TaskFields, TaskRow, toColumns, toTask } from './tasks.logic';

/** O quadro de tarefas dos dois. Atualiza-se sozinho quando o outro cria, muda ou apaga alguma. */
@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;

  readonly items = signal<Task[]>([]);
  readonly loaded = signal(false);
  readonly loadFailed = signal(false);
  readonly mineOpen = computed(() => openForMe(this.items(), this.auth.userId()));

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      // Recarrega quando a rede volta, a app volta ao primeiro plano ou a sessão se renova.
      this.auth.reload();
      untracked(() => {
        if (userId) {
          void this.load();
          this.listen();
        } else {
          this.stopListening();
          this.items.set([]);
          this.loaded.set(false);
        }
      });
    });
  }

  async load(): Promise<void> {
    // Com a sessão só guardada (sem rede), um pedido iria como anónimo: espera-se pela renovação.
    if (this.auth.stale()) return;
    const { data, error } = await this.supabase.from('tasks').select('*').order('created_at', { ascending: false }).returns<TaskRow[]>();
    if (error || !data) {
      this.loadFailed.set(true);
      return;
    }
    this.loadFailed.set(false);
    this.items.set(data.map(toTask));
    this.loaded.set(true);
  }

  async add(fields: TaskFields): Promise<void> {
    const { error } = await this.supabase.from('tasks').insert(toColumns(fields));
    if (error) throw error;
    await this.load();
  }

  /** Muda logo no ecrã e volta atrás se a base de dados recusar. */
  async update(id: string, changes: Partial<TaskFields>): Promise<void> {
    if (!Object.keys(changes).length) return;
    const before = this.items();
    this.items.update((items) =>
      items.map((task) =>
        task.id === id
          ? { ...task, ...changes, doneAt: changes.status && changes.status !== task.status ? (changes.status === 'done' ? new Date().toISOString() : null) : task.doneAt }
          : task,
      ),
    );
    const { error } = await this.supabase.from('tasks').update(toColumns(changes)).eq('id', id);
    if (error) {
      this.items.set(before);
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase.from('tasks').delete().eq('id', id);
    if (error) throw error;
    await this.load();
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-tasks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
