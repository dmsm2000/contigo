import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { BackGestureService } from './core/back-gesture.service';
import { BadgeService } from './core/badge.service';
import { LanguageService } from './core/language.service';
import { NavigationHistory } from './core/navigation-history.service';
import { OfflineSyncService } from './core/offline-sync.service';
import { ProfileService } from './core/profile.service';
import { ThemeService } from './core/theme.service';
import { UpdateService } from './core/update.service';
import { ReturnToViewService } from './features/trips/return-to-view.service';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet],
  template: `
    <ion-app>
      <ion-router-outlet></ion-router-outlet>
      <!-- Por trás das horas e da bateria na app instalada (ver .ct-status-band em styles.scss). -->
      <div class="ct-status-band" aria-hidden="true"></div>
    </ion-app>
  `,
})
export class App {
  constructor() {
    // Aplica o tema e a língua logo ao arrancar, antes do primeiro ecrã.
    inject(ThemeService);
    inject(LanguageService);
    inject(ProfileService);
    // Procura versões novas ao abrir e sempre que a app volta ao primeiro plano.
    inject(UpdateService);
    // Conta as navegações desde o início, para a seta de voltar saber se há de onde voltar.
    inject(NavigationHistory);
    // Voltar com uma janela aberta fecha a janela; o gesto do sistema não leva uma segunda animação por cima.
    inject(BackGestureService);
    // Guarda no telemóvel os ficheiros da viagem que aí vem, para abrirem sem rede.
    inject(OfflineSyncService);
    // Se abrir um documento fora da app reabriu a app de raiz, volta ao sítio onde se estava.
    inject(ReturnToViewService);
    // O número de dias para o próximo encontro no ícone da app (com os avisos ligados).
    inject(BadgeService);
    // As entradas em escada (.ct-rise) só se veem na primeira visita a cada ecrã: ao voltar a um separador ele já está
    // lá, como numa app nativa, em vez de os cartões subirem outra vez. (Os eventos do Ionic não sobem: apanham-se na descida.)
    document.addEventListener('ionViewWillLeave', (event) => (event.target as HTMLElement | null)?.classList.add('ct-seen'), true);
  }
}
