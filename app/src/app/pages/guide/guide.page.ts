import { Component, inject } from '@angular/core';
import { IonContent } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { FirstScreenService } from '../../core/first-screen.service';

/**
 * O guia: o único ecrã da conta do puzzle (ver `guide_accounts`). Não tem menu nem saída: fora daqui não há nada para
 * ver. Por agora é só a casa vazia, onde o puzzle vai entrar.
 */
@Component({
  selector: 'app-guide-page',
  imports: [IonContent, TranslocoPipe],
  template: `
    <ion-content>
      <main class="guide">
        <img class="logo" src="icons/icon.svg" alt="" width="96" height="96" />
        <div class="ct-wordmark wordmark ct-rise" style="--i: 1">Conti<span>·GO</span></div>
        <p class="soon ct-rise" style="--i: 2">{{ 'guide.soon' | transloco }}</p>
      </main>
    </ion-content>
  `,
  styles: `
    .guide {
      min-height: 100%;
      box-sizing: border-box;
      padding: calc(40px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .logo {
      border-radius: 26px;
    }
    .wordmark {
      margin-top: 16px;
      font-size: 40px;
    }
    .soon {
      margin: 12px 0 0;
      font-size: 15px;
      color: var(--ct-mu);
    }
  `,
})
export class GuidePage {
  constructor() {
    // Não há dados do Início para esperar: o ecrã de abertura pode sair já.
    inject(FirstScreenService).ready();
  }
}
