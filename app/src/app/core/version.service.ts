import { computed, inject, Injectable, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { UpdateService } from './update.service';
import { APP_VERSION } from './version';
import { parseVersion, VersionInfo, versionStatus } from './version.logic';

/**
 * Que versão está a correr e se é a mais recente: pergunta ao servidor (version.json, escrito em cada deploy) ao abrir
 * e sempre que a app volta ao primeiro plano, e compara o número do deploy.
 */
@Injectable({ providedIn: 'root' })
export class VersionService {
  private readonly document = inject(DOCUMENT);
  private readonly update = inject(UpdateService);

  readonly current: VersionInfo = APP_VERSION;
  /** A versão que está no servidor: null enquanto se pergunta, 'offline' se não deu. */
  readonly latest = signal<VersionInfo | 'offline' | null>(null);
  readonly status = computed(() => versionStatus(this.current, this.latest()));
  readonly newer = computed(() => {
    const latest = this.latest();
    return latest && latest !== 'offline' ? latest : null;
  });
  readonly updating = signal(false);
  /** Carregou-se em atualizar mas a versão nova ainda não está pronta no telemóvel (acabou de sair): tenta-se daqui a pouco. */
  readonly notReady = signal(false);

  constructor() {
    if (this.current.build === 0) return;
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') void this.check();
    });
    void this.check();
  }

  /** Pergunta ao servidor qual é a versão de agora (sem usar a cópia guardada). */
  async check(): Promise<void> {
    if (this.current.build === 0) return;
    try {
      const url = new URL('version.json', this.document.baseURI);
      url.searchParams.set('ngsw-bypass', 'true');
      url.searchParams.set('t', String(Date.now()));
      const response = await fetch(url, { cache: 'no-store' });
      const parsed = response.ok ? parseVersion(await response.json()) : null;
      this.latest.set(parsed ?? 'offline');
    } catch {
      this.latest.set('offline');
    }
  }

  /** "Atualizar agora": aplica a versão nova (a app recarrega); se não houver, só volta a perguntar. */
  async updateNow(): Promise<void> {
    this.updating.set(true);
    this.notReady.set(false);
    try {
      if (!(await this.update.updateNow())) {
        await this.check();
        this.notReady.set(this.status() === 'outdated');
      }
    } finally {
      this.updating.set(false);
    }
  }
}
