import { inject, Injectable } from '@angular/core';
import { AlertController } from '@ionic/angular';
import { TranslocoService } from '@jsverse/transloco';
import { MeetingsService } from '../../core/meetings.service';

/** Terminar um encontro que está a decorrer (no Início ou dentro dele): pergunta primeiro, e avisa se não conseguiu guardar. */
@Injectable({ providedIn: 'root' })
export class EndMeetingService {
  private readonly alerts = inject(AlertController);
  private readonly transloco = inject(TranslocoService);
  private readonly meetings = inject(MeetingsService);

  /** Devolve se o encontro ficou terminado. */
  async ask(id: string): Promise<boolean> {
    const t = (key: string) => this.transloco.translate(key);
    const alert = await this.alerts.create({
      header: t('meeting.endTitle'),
      message: t('meeting.endText'),
      buttons: [
        { text: t('meeting.endKeep'), role: 'cancel' },
        { text: t('meeting.end'), role: 'confirm' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm') return false;
    try {
      await this.meetings.end(id);
      return true;
    } catch {
      const failed = await this.alerts.create({ message: t('meeting.errors.save'), buttons: [t('common.close')] });
      await failed.present();
      return false;
    }
  }
}
