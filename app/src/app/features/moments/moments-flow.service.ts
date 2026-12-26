import { inject, Injectable } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { TranslocoService } from '@jsverse/transloco';
import { MomentComposeModal } from './moment-compose.modal';
import { MomentViewerModal } from './moment-viewer.modal';

/** Abre a escolha da foto, o ecrã de partilhar e o de ver os momentos. */
@Injectable({ providedIn: 'root' })
export class MomentsFlowService {
  private readonly modals = inject(ModalController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private opening = false;
  private input: HTMLInputElement | null = null;

  /**
   * Partilhar um momento. Por defeito abre logo a câmara (a de trás; no iPhone dá para trocar para a da frente);
   * com 'library' ou 'ask' não se força a câmara: o iPhone pergunta ele próprio (tirar foto ou vídeo, ou a galeria). Tem de ser chamado diretamente de um toque, senão o iPhone não abre nada.
   */
  share(source: 'camera' | 'library' | 'ask' = 'camera'): void {
    const input = this.picker();
    // "capture" faz o telemóvel abrir a câmara diretamente, em vez de perguntar de onde vem a foto.
    if (source === 'camera') input.setAttribute('capture', 'environment');
    else input.removeAttribute('capture');
    // Limpa a escolha anterior: sem isto, escolher o mesmo ficheiro duas vezes não dispara nada.
    input.value = '';
    input.click();
  }

  /**
   * O seletor de ficheiros é um só, criado uma vez e deixado no documento. Com um `<input>` novo e solto a cada toque,
   * o iPhone podia deitá-lo fora enquanto a câmara estava aberta e a primeira foto perdia-se (só a segunda chegava).
   */
  private picker(): HTMLInputElement {
    if (this.input?.isConnected) return this.input;
    const input = document.createElement('input');
    input.type = 'file';
    // Foto ou vídeo: na câmara do iPhone dá para mudar para "Vídeo" (até 30 s).
    input.accept = 'image/*,video/*';
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    // Fora do ecrã, mas não `display: none`: alguns browsers ignoram o clique em inputs escondidos.
    input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) void this.compose(file);
    });
    document.body.appendChild(input);
    this.input = input;
    return input;
  }

  /** Ver momentos de uma pessoa: os de `ids`, por essa ordem, a começar em `startId`. */
  async view(authorId: string, ids: readonly string[], startId: string): Promise<void> {
    await this.present(() =>
      this.modals.create({ component: MomentViewerModal, componentProps: { authorId, ids, startId }, cssClass: 'ct-modal' }),
    );
  }

  private async compose(file: File): Promise<void> {
    await this.present(async () => {
      const modal = await this.modals.create({ component: MomentComposeModal, componentProps: { file }, cssClass: 'ct-modal' });
      void modal.onDidDismiss().then(async ({ role }) => {
        if (role !== 'shared') return;
        const toast = await this.toasts.create({ message: this.transloco.translate('moments.shared'), duration: 2000, position: 'top' });
        await toast.present();
      });
      return modal;
    });
  }

  private async present(create: () => Promise<HTMLIonModalElement>): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    try {
      const modal = await create();
      await modal.present();
    } finally {
      this.opening = false;
    }
  }
}
