import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { RealtimeChannel } from '@supabase/supabase-js';
import { AuthService } from './auth.service';
import { ConnectivityService } from './connectivity.service';
import {
  costSummary,
  DraftItem,
  Itinerary,
  ItemFields,
  ItineraryItem,
  ItineraryItemRow,
  ItineraryRow,
  Pace,
  ParsedItinerary,
  reorderDay,
  toItinerary,
  toItineraryItem,
} from './itinerary.logic';
import { readSnapshot, writeSnapshot } from './offline-store';
import { SupabaseService } from './supabase.service';
import { TripPlanService } from './trip-plan.service';

const TABLES = ['trip_itineraries', 'trip_itinerary_items'] as const;
/** O que se escreveu no último pedido de cada viagem, até a resposta ser colada (o iPhone pode fechar a app entretanto). */
const PENDING_KEY = 'contigo.itinerary-request';

/** O ritmo e o que os dois querem, como foram no pedido ao chat. */
export interface RequestSettings {
  pace: Pace;
  wants: string;
}

/** O que aconteceu ao colar a resposta: passou a ser o roteiro, ou ficou como proposta ao lado do que já havia. */
export type ImportResult = 'itinerary' | 'proposal';

function itemRow(item: ItemFields) {
  return {
    day: item.day,
    start_time: item.startTime,
    end_time: item.endTime,
    title: item.title,
    category: item.category,
    description: item.description,
    place_name: item.placeName,
    address: item.address,
    cost_eur: item.costEur,
    booking: item.booking,
    link: item.link,
    tip: item.tip,
  };
}

/**
 * Os roteiros das viagens: o roteiro (editável) e, quando se pede uma nova versão ao chat, uma proposta ao lado dele.
 * Atualiza-se sozinho quando o outro cola, aceita ou apaga alguma coisa.
 */
@Injectable({ providedIn: 'root' })
export class ItineraryService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);
  private readonly plan = inject(TripPlanService);
  private readonly connectivity = inject(ConnectivityService);
  private channel: RealtimeChannel | null = null;

  readonly itineraries = signal<Itinerary[]>([]);
  readonly loaded = signal(false);
  /** A última tentativa de ir buscar os roteiros falhou (por exemplo, sem rede): o que se vê é a cópia da última vez. */
  readonly loadFailed = signal(false);

  private readonly byTrip = computed(() => {
    const map = new Map<string, { draft: Itinerary | null; accepted: Itinerary | null }>();
    for (const itinerary of this.itineraries()) {
      const entry = map.get(itinerary.tripId) ?? { draft: null, accepted: null };
      entry[itinerary.status] = itinerary;
      map.set(itinerary.tripId, entry);
    }
    return map;
  });

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      const stale = this.auth.stale();
      // Recarrega quando a rede volta ou a app volta ao primeiro plano.
      this.connectivity.refresh();
      untracked(() => {
        if (userId) {
          this.restore(userId);
          void this.load();
          if (!stale) this.listen();
        } else {
          this.stopListening();
          this.itineraries.set([]);
          this.loaded.set(false);
        }
      });
    });
  }

  /** O roteiro da última vez, para aparecer logo (e sem rede): a rede só o atualiza. */
  private restore(userId: string): void {
    if (this.loaded()) return;
    const itineraries = readSnapshot<ItineraryRow>(userId, 'itineraries');
    const items = readSnapshot<ItineraryItemRow>(userId, 'itinerary-items');
    if (!itineraries || !items) return;
    this.apply(itineraries, items);
  }

  private apply(itineraries: ItineraryRow[], items: ItineraryItemRow[]): void {
    const byItinerary = new Map<string, ItineraryItem[]>();
    for (const row of items) {
      const item = toItineraryItem(row);
      byItinerary.set(item.itineraryId, [...(byItinerary.get(item.itineraryId) ?? []), item]);
    }
    this.itineraries.set(itineraries.map((row) => toItinerary(row, byItinerary.get(row.id) ?? [])));
    this.loaded.set(true);
  }

  /** O rascunho e o roteiro aceite de uma viagem (qualquer um pode não existir). */
  of(tripId: string): { draft: Itinerary | null; accepted: Itinerary | null } {
    return this.byTrip().get(tripId) ?? { draft: null, accepted: null };
  }

  async load(): Promise<void> {
    // Com a sessão só guardada (sem rede), um pedido iria como anónimo e voltaria vazio: fica a cópia.
    if (this.auth.stale()) return;
    const [itineraries, items] = await Promise.all([
      this.supabase.from('trip_itineraries').select('*').returns<ItineraryRow[]>(),
      this.supabase.from('trip_itinerary_items').select('*').order('day').order('position').returns<ItineraryItemRow[]>(),
    ]);
    if (itineraries.error || items.error) {
      this.loadFailed.set(true);
      return;
    }
    this.loadFailed.set(false);
    this.apply(itineraries.data ?? [], items.data ?? []);
    const userId = this.auth.userId();
    if (userId) {
      writeSnapshot(userId, 'itineraries', itineraries.data ?? []);
      writeSnapshot(userId, 'itinerary-items', items.data ?? []);
    }
  }

  /** O ritmo e o que querem do último pedido feito para esta viagem e ainda sem resposta colada. */
  pendingRequest(tripId: string): RequestSettings | null {
    try {
      const all = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') as Record<string, RequestSettings>;
      return all[tripId] ?? null;
    } catch {
      return null;
    }
  }

  rememberRequest(tripId: string, settings: RequestSettings): void {
    try {
      const all = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') as Record<string, RequestSettings>;
      all[tripId] = settings;
      localStorage.setItem(PENDING_KEY, JSON.stringify(all));
    } catch {
      // Sem armazenamento: o pedido só não fica lembrado.
    }
  }

  private forgetRequest(tripId: string): void {
    try {
      const all = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') as Record<string, RequestSettings>;
      delete all[tripId];
      localStorage.setItem(PENDING_KEY, JSON.stringify(all));
    } catch {
      // Nada a fazer.
    }
  }

  /**
   * Guarda o que veio do chat. Sem roteiro, passa logo a ser o roteiro (pode-se mexer em tudo depois); com roteiro, fica
   * como proposta de nova versão, no lugar da proposta anterior (se havia), até se escolher.
   */
  async importDraft(tripId: string, parsed: ParsedItinerary): Promise<ImportResult> {
    const current = this.of(tripId).accepted;
    const status = current ? 'draft' : 'accepted';
    const settings = this.pendingRequest(tripId) ?? (current ? { pace: current.pace, wants: current.wants } : null);
    // A proposta anterior (ou um rascunho antigo, de quando se tinha de aceitar) dá lugar a esta.
    await this.run(this.supabase.from('trip_itineraries').delete().eq('trip_id', tripId).eq('status', 'draft'), false);
    const id = await this.insertItinerary({ trip_id: tripId, status, summary: parsed.summary, tips: parsed.tips }, settings);
    if (parsed.items.length) {
      const rows = parsed.items.map((item: DraftItem) => ({ itinerary_id: id, trip_id: tripId, position: item.position, ...itemRow(item) }));
      await this.run(this.supabase.from('trip_itinerary_items').insert(rows), false);
    }
    this.forgetRequest(tripId);
    await this.load();
    return status === 'accepted' ? 'itinerary' : 'proposal';
  }

  /** Um roteiro vazio, para se fazer à mão. */
  async createEmpty(tripId: string): Promise<void> {
    if (this.of(tripId).accepted) return;
    await this.insertItinerary({ trip_id: tripId, status: 'accepted', summary: null, tips: [] }, null);
    await this.load();
  }

  /**
   * Cria o registo do roteiro com o ritmo e o que querem. Se a base de dados ainda não tem essas colunas (o SQL do
   * roteiro editável por correr), guarda-o sem elas em vez de falhar.
   */
  private async insertItinerary(row: Record<string, unknown>, settings: { pace: Pace | null; wants: string | null } | null): Promise<string> {
    const extra = settings ? { pace: settings.pace, wants: settings.wants?.trim().slice(0, 1500) || null } : {};
    let result = await this.supabase.from('trip_itineraries').insert({ ...row, ...extra }).select('id').single<{ id: string }>();
    if (result.error && settings && /pace|wants/.test(result.error.message)) {
      result = await this.supabase.from('trip_itineraries').insert(row).select('id').single<{ id: string }>();
    }
    if (result.error || !result.data) throw new Error(result.error?.message ?? 'insert');
    return result.data.id;
  }

  /** Junta (sem `id`) ou muda uma atividade do roteiro, e volta a pôr os dias por ordem de hora. */
  async saveItem(itinerary: Itinerary, fields: ItemFields, id?: string): Promise<void> {
    const before = id ? itinerary.items.find((item) => item.id === id) : undefined;
    let savedId = id;
    if (id) {
      await this.run(this.supabase.from('trip_itinerary_items').update(itemRow(fields)).eq('id', id), false);
    } else {
      const position = itinerary.items.filter((item) => item.day === fields.day).reduce((max, item) => Math.max(max, item.position + 1), 0);
      const { data, error } = await this.supabase
        .from('trip_itinerary_items')
        .insert({ itinerary_id: itinerary.id, trip_id: itinerary.tripId, position, ...itemRow(fields) })
        .select('id')
        .single<{ id: string }>();
      if (error || !data) throw new Error(error?.message ?? 'insert');
      savedId = data.id;
    }
    // A atividade como fica, junto das outras do mesmo dia: a nova posição é pela hora.
    const others = itinerary.items.filter((item) => item.id !== savedId);
    const mine = { id: savedId as string, day: fields.day, startTime: fields.startTime, position: before && before.day === fields.day ? before.position : 999 };
    const days = new Set([fields.day, ...(before ? [before.day] : [])]);
    for (const day of days) {
      const list = [...others.filter((item) => item.day === day), ...(day === fields.day ? [mine] : [])];
      for (const change of reorderDay(list)) {
        await this.run(this.supabase.from('trip_itinerary_items').update({ position: change.position }).eq('id', change.id), false);
      }
    }
    await this.load();
  }

  async discardDraft(tripId: string): Promise<void> {
    await this.run(this.supabase.from('trip_itineraries').delete().eq('trip_id', tripId).eq('status', 'draft'));
  }

  async removeAccepted(tripId: string): Promise<void> {
    await this.run(this.supabase.from('trip_itineraries').delete().eq('trip_id', tripId).eq('status', 'accepted'));
  }

  async removeItem(id: string): Promise<void> {
    await this.run(this.supabase.from('trip_itinerary_items').delete().eq('id', id));
  }

  /** A proposta passa a ser o roteiro da viagem, no lugar do anterior. */
  async accept(tripId: string): Promise<void> {
    const draft = this.of(tripId).draft;
    if (!draft) return;
    await this.run(this.supabase.from('trip_itineraries').delete().eq('trip_id', tripId).eq('status', 'accepted'));
    await this.run(this.supabase.from('trip_itineraries').update({ status: 'accepted' }).eq('id', draft.id));
  }

  /** Põe os custos do roteiro nas estimativas do orçamento (comida, atividades, transportes e outros). */
  async useInBudget(tripId: string): Promise<void> {
    const accepted = this.of(tripId).accepted;
    if (!accepted) return;
    const { byCategory } = costSummary(accepted.items);
    // Só se mexe nas categorias que o roteiro tem: as outras estimativas ficam como estavam.
    for (const category of ['food', 'activities', 'transport', 'other'] as const) {
      const amount = byCategory[category];
      if (amount !== undefined) await this.plan.setBudgetLine(tripId, category, amount);
    }
  }

  private async run(query: PromiseLike<{ error: { message: string } | null }>, reload = true): Promise<void> {
    const { error } = await query;
    if (error) throw new Error(error.message);
    if (reload) await this.load();
  }

  private listen(): void {
    if (this.channel) return;
    const reload = () => void this.load();
    let channel = this.supabase.channel('contigo-itinerary');
    for (const table of TABLES) channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload);
    this.channel = channel.subscribe();
  }

  private stopListening(): void {
    if (!this.channel) return;
    void this.supabase.removeChannel(this.channel);
    this.channel = null;
  }
}
