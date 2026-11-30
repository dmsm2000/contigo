import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { parseReturnPoint, ReturnPoint } from './return-point.logic';

const KEY = 'contigo.return-point';

/**
 * Lembra onde se estava quando se abriu um documento fora da app, para a app voltar lá se, ao fechar o documento, o
 * iPhone a reabrir de raiz (no Início). Se a página não chegou a recarregar, o ponto não faz falta e apaga-se quando a
 * app volta ao primeiro plano.
 */
@Injectable({ providedIn: 'root' })
export class ReturnPointService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  /** Esta página é que guardou o ponto (ou seja, não recarregou desde então). */
  private rememberedHere = false;

  constructor() {
    this.document.addEventListener('visibilitychange', () => {
      // Voltou sem recarregar: está tudo como estava, o ponto já não serve.
      if (this.document.visibilityState === 'visible' && this.rememberedHere) this.forget();
    });
  }

  /** Guarda a página de agora e, se o detalhe de uma viagem está aberto por cima, qual é. */
  remember(tripId: string | null): void {
    const detailOpen = !!this.document.querySelector('app-trip-detail-modal');
    const point: ReturnPoint = { path: this.router.url.split(/[?#]/)[0] || '/home', tripId: detailOpen ? tripId : null, at: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(point));
      this.rememberedHere = true;
    } catch {
      // Sem armazenamento: só não se volta ao sítio.
    }
  }

  /** O ponto guardado (e apaga-o: só serve uma vez). */
  take(): ReturnPoint | null {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      return null;
    }
    this.forget();
    return parseReturnPoint(raw, Date.now());
  }

  private forget(): void {
    this.rememberedHere = false;
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nada a fazer.
    }
  }
}
