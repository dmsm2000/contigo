// Lógica pura das notificações: sem Angular nem rede, para se testar facilmente.

/**
 * on: este telemóvel recebe avisos · off: pode ligar · blocked: o telemóvel recusou (só se muda nos Ajustes) ·
 * needsInstall: no iPhone só funciona com a app instalada no ecrã principal · unsupported: este navegador não sabe.
 */
export type PushState = 'on' | 'off' | 'blocked' | 'needsInstall' | 'unsupported';

export interface PushEnvironment {
  /** O service worker está ativo (não está em desenvolvimento). */
  serviceWorker: boolean;
  /** O navegador tem a API de notificações. */
  hasNotifications: boolean;
  permission: 'default' | 'granted' | 'denied';
  /** A app está aberta a partir do ecrã principal (instalada). */
  standalone: boolean;
  /** É um iPhone ou iPad. */
  ios: boolean;
  subscribed: boolean;
}

export function pushState(env: PushEnvironment): PushState {
  if (!env.serviceWorker || !env.hasNotifications) return env.ios && !env.standalone ? 'needsInstall' : 'unsupported';
  // No iPhone, fora da app instalada, não existe a API de notificações: é preciso instalar primeiro.
  if (env.ios && !env.standalone) return 'needsInstall';
  if (env.permission === 'denied') return 'blocked';
  return env.subscribed && env.permission === 'granted' ? 'on' : 'off';
}

/** Os assuntos que ficam ligados (ou desligados) depois de um toque no interruptor. */
export function toggleTopic<T extends string>(topics: readonly T[], topic: T, on: boolean): T[] {
  const without = topics.filter((t) => t !== topic);
  return on ? [...without, topic] : without;
}

/** Quanto tempo o convite fica escondido depois de se carregar em "Agora não". */
export const PROMPT_SNOOZE_DAYS = 7;

/** O convite para ativar os avisos: só quando se pode ativar e ainda não se escondeu (até `snoozedUntil`, em ms). */
export function shouldPromptPush(state: PushState, snoozedUntil: number | null, now: number): boolean {
  return state === 'off' && (snoozedUntil === null || now >= snoozedUntil);
}
