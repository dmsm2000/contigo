// As novidades: o que o outro foi fazendo na app. Lógica pura (sem Angular nem rede) para se testar facilmente.

export interface ActivityRow {
  id: string;
  actor: string | null;
  kind: string;
  trip_id: string | null;
  data: Record<string, unknown> | null;
  created_at: string;
}

export interface ActivityItem {
  id: string;
  actor: string | null;
  kind: string;
  tripId: string | null;
  data: Record<string, unknown>;
  createdAt: string;
}

export function toActivity(row: ActivityRow): ActivityItem {
  return { id: row.id, actor: row.actor, kind: row.kind, tripId: row.trip_id, data: row.data ?? {}, createdAt: row.created_at };
}

/** Os tipos de novidade que se juntam quando acontecem seguidos ("registou 3 despesas"). */
const MERGEABLE = new Set(['expense', 'photo_added', 'doc_added', 'note_added', 'thought', 'moment_added']);
/** Quanto tempo no máximo entre duas novidades iguais para ficarem numa só. */
const MERGE_WINDOW_MS = 30 * 60_000;

export interface ActivityEntry {
  /** A mais recente das juntas (para a hora e o destino). */
  latest: ActivityItem;
  items: ActivityItem[];
  count: number;
  /** Nas despesas, o total. */
  total: number | null;
}

function amountOf(item: ActivityItem): number {
  return Number(item.data['amount'] ?? 0) || 0;
}

/** Junta as novidades iguais, do mesmo autor e da mesma viagem, que aconteceram seguidas. Entra e sai do mais recente para o mais antigo. */
export function collapse(items: readonly ActivityItem[]): ActivityEntry[] {
  const entries: ActivityEntry[] = [];
  for (const item of items) {
    const last = entries[entries.length - 1];
    const same =
      last &&
      MERGEABLE.has(item.kind) &&
      last.latest.kind === item.kind &&
      last.latest.actor === item.actor &&
      last.latest.tripId === item.tripId &&
      Date.parse(last.items[last.items.length - 1].createdAt) - Date.parse(item.createdAt) <= MERGE_WINDOW_MS;
    if (same) {
      last.items.push(item);
      last.count++;
      if (last.total !== null) last.total = Math.round((last.total + amountOf(item)) * 100) / 100;
    } else {
      entries.push({ latest: item, items: [item], count: 1, total: item.kind === 'expense' ? amountOf(item) : null });
    }
  }
  return entries;
}

/** Só conta o que o outro fez, e que é mais recente do que a última vez que se leu. */
export function isUnread(item: Pick<ActivityItem, 'actor' | 'createdAt'>, me: string | null, readAt: string | null): boolean {
  if (!me || item.actor === me) return false;
  return !readAt || item.createdAt > readAt;
}

/**
 * O aviso de um momento novo já está tratado: o momento foi visto (ou já desapareceu). `pending` são os instantes (ms) dos
 * momentos do outro que ainda não vi; `null` enquanto os momentos não carregaram (então não se decide nada). O aviso e o
 * momento nascem na mesma transação do servidor, por isso têm exatamente o mesmo instante.
 */
export function momentHandled(item: Pick<ActivityItem, 'kind' | 'createdAt'>, pending: ReadonlySet<number> | null): boolean {
  return pending !== null && item.kind === 'moment_added' && !pending.has(Date.parse(item.createdAt));
}

export function unreadCount(
  items: readonly ActivityItem[],
  me: string | null,
  readAt: string | null,
  pendingMoments: ReadonlySet<number> | null = null,
): number {
  return items.filter((item) => isUnread(item, me, readAt) && !momentHandled(item, pendingMoments)).length;
}

export type ActivityTarget = { type: 'trip'; tripId: string } | { type: 'page'; path: string } | null;

const PAGE_OF: Record<string, string> = {
  deposit: '/expenses',
  house_in: '/house',
  house_out: '/house',
  meeting_added: '/availability',
  meeting_cancelled: '/availability',
  wish_added: '/wishlist',
  idea_added: '/tasks',
  task_assigned: '/tasks',
  task_shared: '/tasks',
  task_done: '/tasks',
  voucher_added: '/vouchers',
  voucher_requested: '/vouchers',
  voucher_used: '/vouchers',
  voucher_done: '/vouchers',
  moment_added: '/home',
  moment_loved: '/home',
  moment_replied: '/home',
  journey_departed: '/home',
  journey_landed: '/home',
  journey_arrived: '/home',
  journey_departed_back: '/home',
  journey_landed_back: '/home',
  journey_arrived_back: '/home',
  journey_delayed: '/home',
};

/** Para onde leva tocar na novidade: a viagem, ou a página onde a coisa vive. */
export function targetOf(item: Pick<ActivityItem, 'kind' | 'tripId'>): ActivityTarget {
  if (PAGE_OF[item.kind]) return { type: 'page', path: PAGE_OF[item.kind] };
  if (item.kind === 'expense') return item.tripId ? { type: 'trip', tripId: item.tripId } : { type: 'page', path: '/expenses' };
  return item.tripId ? { type: 'trip', tripId: item.tripId } : null;
}

const ICONS: Record<string, string> = {
  expense: 'receipt-outline',
  deposit: 'cash-outline',
  house_in: 'leaf-outline',
  house_out: 'leaf-outline',
  meeting_added: 'heart-outline',
  meeting_cancelled: 'heart-dislike-outline',
  trip_planned: 'airplane-outline',
  trip_past: 'images-outline',
  trip_drawn: 'dice-outline',
  trip_status: 'flag-outline',
  trip_dates: 'calendar-outline',
  stay_added: 'bed-outline',
  stay_chosen: 'bed-outline',
  leg_added: 'navigate-outline',
  leg_chosen: 'navigate-outline',
  plan_approved: 'checkmark-circle-outline',
  itinerary_accepted: 'map-outline',
  itinerary_draft: 'map-outline',
  doc_added: 'document-text-outline',
  note_added: 'create-outline',
  photo_added: 'camera-outline',
  wish_added: 'heart-outline',
  idea_added: 'bulb-outline',
  task_assigned: 'checkbox-outline',
  task_shared: 'people-outline',
  task_done: 'checkmark-done-outline',
  voucher_added: 'ticket-outline',
  voucher_requested: 'hand-left-outline',
  voucher_used: 'checkmark-outline',
  voucher_done: 'checkmark-done-outline',
  thought: 'heart-outline',
  moment_added: 'camera-outline',
  moment_loved: 'heart-outline',
  moment_replied: 'chatbubble-outline',
  journey_departed: 'airplane-outline',
  journey_landed: 'location-outline',
  journey_arrived: 'heart-outline',
  journey_departed_back: 'airplane-outline',
  journey_landed_back: 'location-outline',
  journey_arrived_back: 'home-outline',
  journey_delayed: 'time-outline',
};

export function iconOf(kind: string): string {
  return ICONS[kind] ?? 'sparkles-outline';
}

/** A chave do texto: as que se juntam têm uma forma no singular e outra no plural. */
export function messageKey(entry: ActivityEntry): string {
  const kind = entry.latest.kind;
  return `activity.kind.${kind}${MERGEABLE.has(kind) ? (entry.count > 1 ? '_other' : '_one') : ''}`;
}

/** O dia ("2026-11-30") de um instante, no relógio do telemóvel. */
export function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export interface ActivityDay {
  day: string;
  entries: ActivityEntry[];
}

/** As novidades agrupadas por dia, a mais recente primeiro. */
export function groupByDay(entries: readonly ActivityEntry[]): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const entry of entries) {
    const day = dayKey(entry.latest.createdAt);
    const last = days[days.length - 1];
    if (last && last.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
