import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronBackOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { FirstScreenService } from '../../core/first-screen.service';

/**
 * O guia: o único ecrã da conta do puzzle (ver `guide_accounts`). Não tem menu: fora daqui não há nada para ver. A seta
 * de cima volta ao ecrã de entrada (termina a sessão). Por agora é só a casa vazia, onde o puzzle vai entrar.
 */
@Component({
  selector: 'app-guide-page',
  imports: [IonContent, IonIcon, TranslocoPipe],
  template: `
    <ion-content>
      <button class="ct-icon-btn back" type="button" [disabled]="leaving()" (click)="back()" [attr.aria-label]="'guide.back' | transloco">
        <ion-icon name="chevron-back-outline" aria-hidden="true"></ion-icon>
      </button>
      @if (offline()) {
        <p class="offline" role="status">{{ 'guide.offline' | transloco }}</p>
      }
      <main class="guide">
        <img class="logo" src="icons/icon.svg" alt="" width="96" height="96" />
        <div class="ct-wordmark wordmark ct-rise" style="--i: 1">Conti<span>·GO</span></div>
        <p class="soon ct-rise" style="--i: 2">{{ 'guide.soon' | transloco }}</p>
      </main>
    </ion-content>
  `,
  styles: `
    .back {
      position: absolute;
      z-index: 1;
      top: calc(8px + env(safe-area-inset-top));
      left: 8px;
    }
    .offline {
      position: absolute;
      z-index: 1;
      top: calc(18px + env(safe-area-inset-top));
      left: 60px;
      right: 16px;
      margin: 0;
      font-size: 13px;
      color: var(--ct-mu);
    }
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly leaving = signal(false);
  /** Sem rede não se volta à entrada (ver `AuthService.signOut`): fica no guia e diz porquê. */
  protected readonly offline = signal(false);

  constructor() {
    addIcons({ chevronBackOutline });
    // Não há dados do Início para esperar: o ecrã de abertura pode sair já.
    inject(FirstScreenService).ready();
  }

  /** Volta ao ecrã de entrada. */
  protected async back(): Promise<void> {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.offline.set(false);
    try {
      if (await this.auth.signOut()) await this.router.navigateByUrl('/login', { replaceUrl: true });
      else this.offline.set(true);
    } finally {
      this.leaving.set(false);
    }
  }
}
