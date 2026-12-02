// Os separadores da barra de baixo e os ecrãs que se abrem dentro deles. Lógica pura, para se testar facilmente.

export const TABS = ['home', 'map', 'availability', 'us'] as const;
export type Tab = (typeof TABS)[number];

/** O separador onde se começa quando ainda não se está em nenhum (por exemplo, ao abrir um link direto). */
const DEFAULT_TAB: Tab = 'us';

function firstSegment(url: string): string {
  return url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
}

/** O separador desta morada ("/us/vouchers" → "us"), ou nulo se não estiver dentro de um. */
export function tabOf(url: string): Tab | null {
  const first = firstSegment(url);
  return (TABS as readonly string[]).includes(first) ? (first as Tab) : null;
}

/** A morada de um ecrã de detalhe dentro do separador em que se está: em "/home", "vouchers" → "/home/vouchers". */
export function inTab(currentUrl: string, detail: string): string {
  return `/${tabOf(currentUrl) ?? DEFAULT_TAB}/${detail}`;
}

/** Para onde volta a seta num ecrã de detalhe aberto diretamente: a raiz do separador ("/us/vouchers" → "/us"). */
export function parentOf(url: string): string | null {
  const segments = url.split(/[?#]/)[0].split('/').filter(Boolean);
  const tab = tabOf(url);
  return tab && segments.length > 1 ? `/${tab}` : null;
}
