// Lógica pura do "ponto de regresso": onde a pessoa estava quando abriu um documento (PDF, imagem) fora da app. No
// iPhone, ao fechar o documento a PWA pode voltar a abrir de raiz, no Início; com isto volta-se ao sítio onde se estava.
// Sem Angular nem rede, para se testar facilmente.

/** Passado este tempo, um ponto de regresso já não vale: abrir a app mais tarde é uma abertura normal. */
export const RETURN_POINT_TTL_MS = 20 * 60 * 1000;

export interface ReturnPoint {
  /** A página onde se estava ("/home", "/trips"…). */
  path: string;
  /** A viagem cujo detalhe estava aberto por cima da página, se estava. */
  tripId: string | null;
  /** Quando se abriu o documento (ms). */
  at: number;
}

/** Lê o que ficou guardado; nulo se não há, está estragado ou já passou demasiado tempo. */
export function parseReturnPoint(raw: string | null, now: number): ReturnPoint | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ReturnPoint> | null;
    if (!value || typeof value.path !== 'string' || !value.path.startsWith('/') || typeof value.at !== 'number') return null;
    if (now - value.at > RETURN_POINT_TTL_MS || value.at > now + 60_000) return null;
    return { path: value.path, tripId: typeof value.tripId === 'string' && value.tripId ? value.tripId : null, at: value.at };
  } catch {
    return null;
  }
}

/**
 * Há alguma coisa a repor? A app abriu no Início (ou já na página certa) e falta ir à página onde se estava e/ou
 * reabrir a viagem. Se a pessoa já está noutro sítio, não se mexe.
 */
export function restoreSteps(point: ReturnPoint, currentPath: string): { navigate: boolean; openTripId: string | null } | null {
  const landing = currentPath === '/home' || currentPath === '/';
  if (!landing && currentPath !== point.path) return null;
  const navigate = currentPath !== point.path;
  if (!navigate && !point.tripId) return null;
  return { navigate, openTripId: point.tripId };
}
