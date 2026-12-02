import { inject, Injectable } from '@angular/core';
import { Location } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { parentOf } from './tabs.logic';

/**
 * Sabe se há para onde voltar dentro da app. A seta de voltar usa-a para ir ao sítio de onde se veio (o Início, Nós,
 * o Mapa…) em vez de ir sempre para o mesmo ecrã; se a pessoa chegou diretamente a esta página (um link, o ecrã
 * principal), vai para o ecrã que se escolheu por defeito.
 */
@Injectable({ providedIn: 'root' })
export class NavigationHistory {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private navigations = 0;
  /** A volta que está a andar foi pedida pela própria app (a seta), e não pelo gesto ou pelo botão do sistema. */
  ownBack = false;

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.navigations++);
  }

  /** Mais do que uma navegação desde que a app abriu quer dizer que há um ecrã anterior da própria app. */
  get canGoBack(): boolean {
    return this.navigations > 1;
  }

  back(fallback: string): void {
    if (this.canGoBack) {
      this.ownBack = true;
      this.location.back();
    }
    // Aberto diretamente dentro de um separador ("/us/vouchers"): volta à raiz desse separador.
    else void this.router.navigateByUrl(parentOf(this.router.url) ?? fallback, { replaceUrl: true });
  }
}
