// Lógica pura das definições dos dois: o dia de namoro a partir da data em que começou. Sem Angular nem rede.

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function utcDay(iso: string): number | null {
  const match = ISO.exec(iso);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = Date.UTC(year, month - 1, day);
  // Datas impossíveis (30 de fevereiro) não valem.
  const check = new Date(date);
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? date / 86_400_000 : null;
}

/**
 * Em que dia de namoro estão hoje: o dia da data é o dia 1, o seguinte o 2… Nulo se não há data, se a data não é válida
 * ou se ainda não chegou (a página não mostra nada antes do dia).
 */
export function datingDay(since: string | null | undefined, today: string): number | null {
  if (!since) return null;
  const start = utcDay(since);
  const now = utcDay(today);
  if (start === null || now === null || now < start) return null;
  return now - start + 1;
}

/** A data de namoro, a partir das definições (as linhas `key`/`value` da tabela). */
export function datingSince(rows: readonly { key: string; value: string }[]): string | null {
  const value = rows.find((row) => row.key === 'dating_since')?.value ?? null;
  return value && utcDay(value) !== null ? value : null;
}
