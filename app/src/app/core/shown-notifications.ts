/**
 * Fecha os avisos que ficaram no ecrã de bloqueio / centro de notificações deste telemóvel (todos, ou só os de um
 * assunto, pelo `tag`). Sem service worker ou sem permissão não há nada para fechar.
 */
export async function closeShownNotifications(tag?: string): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const shown = (await registration?.getNotifications(tag ? { tag } : undefined)) ?? [];
    shown.forEach((notification) => notification.close());
  } catch {
    // O browser não deixa ler os avisos: ficam como estão.
  }
}
