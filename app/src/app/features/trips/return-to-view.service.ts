import { inject, Injectable, Injector } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { ReturnPointService } from '../../core/return-point.service';
import { restoreSteps } from '../../core/return-point.logic';

/**
 * Ao abrir um documento fora da app (um PDF), o iPhone pode reabrir a app de raiz quando o documento se fecha, no Início.
 * Aqui, se a app abriu pouco depois de se abrir um documento, volta-se à página e à viagem onde se estava.
 */
@Injectable({ providedIn: 'root' })
export class ReturnToViewService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly points = inject(ReturnPointService);
  private readonly injector = inject(Injector);

  constructor() {
    void this.restore();
  }

  private async restore(): Promise<void> {
    const point = this.points.take();
    if (!point) return;
    await this.auth.ready;
    if (!this.auth.session()) return;
    // Espera que a app acabe de escolher onde abrir (o Início, por defeito), a não ser que já tenha acabado.
    if (!this.router.navigated) await firstValueFrom(this.router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    const steps = restoreSteps(point, this.router.url.split(/[?#]/)[0]);
    if (!steps) return;
    if (steps.navigate) await this.router.navigateByUrl(point.path, { replaceUrl: true });
    if (steps.openTripId) {
      // Dá tempo à página para aparecer antes de a viagem subir por cima.
      await new Promise((resolve) => setTimeout(resolve, 350));
      // Só se carrega (e é pesado: traz todos os ecrãs das viagens) quando há mesmo uma viagem para reabrir.
      const { TripFlowService } = await import('./trip-flow.service');
      await this.injector.get(TripFlowService).openDetail(steps.openTripId);
    }
  }
}
