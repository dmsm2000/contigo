// O service worker da app: o do Angular (cache e abrir ao tocar nos avisos) mais uma coisa sua, pôr no ícone o número que
// vem no aviso da contagem ("Faltam 3 dias" → 3; 0 apaga-o). O Angular só gera o ngsw-worker.js no build de produção.
importScripts('./ngsw-worker.js');

self.addEventListener('push', (event) => {
  let badge;
  try {
    badge = event.data && event.data.json().badge;
  } catch {
    return;
  }
  if (typeof badge !== 'number' || !self.navigator || !self.navigator.setAppBadge) return;
  event.waitUntil(badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge());
});
