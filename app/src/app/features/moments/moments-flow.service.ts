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

  /**
   * Partilhar um momento. Por defeito abre logo a câmara (a de trás; no iPhone dá para trocar para a da frente);
   * com 'library', a galeria. Tem de ser chamado diretamente de um toque, senão o iPhone não abre nada.
   */
  share(source: 'camera' | 'library' = 'camera'): void {
    const input = document.createElement('input');
    input.type = 'file';
    // Foto ou vídeo: na câmara do iPhone dá para mudar para "Vídeo" (até 30 s).
    input.accept = 'image/*,video/*';
    // "capture" faz o telemóvel abrir a câmara diretamente, em vez de perguntar de onde vem a foto.
    if (source === 'camera') input.setAttribute('capture', 'environment');
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) void this.compose(file);
    });
    input.click();
  }

  async view(authorId: string): Promise<void> {
    await this.present(() =>
      this.modals.create({ component: MomentViewerModal, componentProps: { authorId }, cssClass: 'ct-modal' }),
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
