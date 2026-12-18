// O contador do Quarto ("no dia X, Y vezes") e o recorde. Puro, para se testar facilmente. Os dias são "AAAA-MM-DD".

export interface LogEntry {
  day: string;
  times: number;
}

export interface LogStats {
  /** As vezes do dia escolhido. */
  day: number;
  month: number;
  year: number;
  total: number;
  /** O dia com mais vezes (se empatar, o primeiro em que se chegou lá). */
  record: LogEntry | null;
}

export function logStats(entries: readonly LogEntry[], day: string): LogStats {
  const month = day.slice(0, 7);
  const year = day.slice(0, 4);
  let record: LogEntry | null = null;
  const stats = { day: 0, month: 0, year: 0, total: 0 };
  for (const entry of entries) {
    if (entry.times <= 0) continue;
    stats.total += entry.times;
    if (entry.day === day) stats.day = entry.times;
    if (entry.day.startsWith(month)) stats.month += entry.times;
    if (entry.day.startsWith(year)) stats.year += entry.times;
    if (!record || entry.times > record.times || (entry.times === record.times && entry.day < record.day)) record = { ...entry };
  }
  return { ...stats, record };
}

/** Somar (ou tirar) num dia, na lista: o que a base de dados também faz. Um dia a zero sai. */
export function applyDelta(entries: readonly LogEntry[], day: string, delta: 1 | -1): LogEntry[] {
  const current = entries.find((e) => e.day === day)?.times ?? 0;
  const times = Math.min(50, Math.max(0, current + delta));
  const rest = entries.filter((e) => e.day !== day);
  return times ? [...rest, { day, times }].sort((a, b) => a.day.localeCompare(b.day)) : rest;
}

/** Passou o recorde que havia (não conta igualar, nem o primeiro dia de sempre). */
export function beatsRecord(before: LogEntry | null, after: LogEntry | null): boolean {
  return !!before && !!after && after.times > before.times;
}

export interface MonthCell {
  day: string;
  /** 1 a 31; 0 = espaço antes do dia 1 (a semana começa à segunda). */
  date: number;
  times: number;
  future: boolean;
}

/** O mês do dia dado, em semanas a começar à segunda, com as vezes de cada dia. */
export function monthGrid(entries: readonly LogEntry[], day: string, today: string): MonthCell[] {
  const [y, m] = day.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const byDay = new Map(entries.map((e) => [e.day, e.times]));
  const cells: MonthCell[] = Array.from({ length: lead }, () => ({ day: '', date: 0, times: 0, future: false }));
  for (let d = 1; d <= days; d++) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: iso, date: d, times: byDay.get(iso) ?? 0, future: iso > today });
  }
  return cells;
}

/** O mesmo dia num mês ao lado ("2026-03-31" − 1 mês → "2026-02-28"). */
export function shiftMonth(day: string, months: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
