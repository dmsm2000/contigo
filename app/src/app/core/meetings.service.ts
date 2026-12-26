import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { todayIso } from './availability.logic';
import { endMeetingNow, Meeting, MeetingPlace, MeetingRow, pastMeetings, toMeeting, upcomingMeetings } from './meetings.logic';
import { SupabaseService } from './supabase.service';

export interface MeetingInput {
  startDate: string;
  endDate: string | null;
  place: MeetingPlace;
  note: string | null;
  startTime: string | null;
  /** Nulo reabre um encontro terminado; sem ele, fica como estava. */
  endedAt?: null;
}

/** Os encontros dos dois (visitas sem ser viagem). Atualiza-se sozinha quando o outro marca ou muda um. */
@Injectable({ providedIn: 'root' })
export class MeetingsService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private channel: RealtimeChannel | null = null;

  readonly items = signal<Meeting[]>([]);
  readonly loaded = signal(false);
  readonly loadFailed = signal(false);

  /** Os que ainda vêm aí (ou estão a decorrer), do mais próximo para o mais distante. */
  readonly upcoming = computed(() => upcomingMeetings(this.items(), todayIso()));
  readonly past = computed(() => pastMeetings(this.items(), todayIso()));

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

  byId(id: string): Meeting | null {
    return this.items().find((meeting) => meeting.id === id) ?? null;
  }

  async load(): Promise<void> {
    // Com a sessão só guardada (sem rede), um pedido iria como anónimo: espera-se pela renovação.
    if (this.auth.stale()) return;
    const { data, error } = await this.supabase.from('meetings').select('*').order('start_date').returns<MeetingRow[]>();
    if (error || !data) {
      this.loadFailed.set(true);
      return;
    }
    this.loadFailed.set(false);
    this.items.set(data.map(toMeeting));
    this.loaded.set(true);
  }

  async add(input: MeetingInput): Promise<void> {
    const { data, error } = await this.supabase.from('meetings').insert(this.toRow(input)).select('*').single<MeetingRow>();
    if (error || !data) throw error ?? new Error('Não foi possível guardar o encontro.');
    this.items.update((items) => [...items, toMeeting(data)]);
  }

  async update(id: string, input: MeetingInput): Promise<void> {
    const { data, error } = await this.supabase.from('meetings').update(input.endedAt === null ? { ...this.toRow(input), ended_at: null } : this.toRow(input)).eq('id', id).select('*').single<MeetingRow>();
    if (error || !data) throw error ?? new Error('Não foi possível guardar o encontro.');
    this.items.update((items) => items.map((item) => (item.id === id ? toMeeting(data) : item)));
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.supabase.from('meetings').delete().eq('id', id);
    if (error) throw error;
    this.items.update((items) => items.filter((item) => item.id !== id));
  }

  /** Dá o encontro por terminado agora. */
  async end(id: string): Promise<void> {
    const meeting = this.byId(id);
    if (!meeting) return;
    const { endDate, endedAt } = endMeetingNow(meeting, new Date());
    const { data, error } = await this.supabase.from('meetings').update({ end_date: endDate, ended_at: endedAt }).eq('id', id).select('*').single<MeetingRow>();
    if (error || !data) throw error ?? new Error('Não foi possível terminar o encontro.');
    this.items.update((items) => items.map((item) => (item.id === id ? toMeeting(data) : item)));
  }

  private toRow(input: MeetingInput) {
    return { start_date: input.startDate, end_date: input.endDate, at_place: input.place, note: input.note, start_time: input.startTime };
  }

  private listen(): void {
    if (this.channel) return;
    this.channel = this.supabase
      .channel('contigo-meetings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meetings' }, () => void this.load())
      .subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
