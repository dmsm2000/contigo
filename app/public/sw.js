// O service worker da app: o do Angular (cache e abrir a página ao tocar nos avisos) mais uma coisa sua, pôr no ícone o
// número que vem no aviso (as novidades por ver, o mesmo do sininho; 0 apaga-o). O ngsw-worker.js só existe no build de produção.
importScripts('./ngsw-worker.js');

self.addEventListener('push', (event) => {
  let badge;
  try {
    badge = event.data && event.data.json().badge;
  } catch {
    return;
  }
  // Um aviso sem número (a contagem da manhã) não mexe no que lá está.
  if (typeof badge !== 'number' || !self.navigator || !self.navigator.setAppBadge) return;
  event.waitUntil(badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge());
});
