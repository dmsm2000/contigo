// O contador do Quarto ("hoje, Y vezes") e o recorde. Puro, para se testar facilmente. Os dias são "AAAA-MM-DD".

export interface LogEntry {
  day: string;
  times: number;
}

export interface LogStats {
  /** As vezes do dia. */
  day: number;
  /** O dia com mais vezes (se empatar, o primeiro em que se chegou lá). */
  record: LogEntry | null;
}

export function logStats(entries: readonly LogEntry[], day: string): LogStats {
  let record: LogEntry | null = null;
  let times = 0;
  for (const entry of entries) {
    if (entry.times <= 0) continue;
    if (entry.day === day) times = entry.times;
    if (!record || entry.times > record.times || (entry.times === record.times && entry.day < record.day)) record = { ...entry };
  }
  return { day: times, record };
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
