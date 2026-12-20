import { Component, computed, inject, input, output, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chatbubbleEllipses, chevronBack, flame, flash, timerOutline, trashOutline } from 'ionicons/icons';
import { INTIMATE_LEVELS, IntimateLevel } from '../../core/intimate.logic';
import { IntimateService } from '../../core/intimate.service';
import { CardKind } from '../../core/intimate-play.logic';
import { formatSeconds } from './play.component';

const TIMES = [null, 30, 60, 120, 300] as const;

/** As cartas vossas: cada um escreve verdades e consequências que só saem ao outro, a meio do jogo. */
@Component({
  selector: 'app-room-cards',
  imports: [IonIcon, TranslocoPipe],
  templateUrl: './cards.component.html',
  styleUrl: './cards.component.scss',
})
export class RoomCardsComponent {
  private readonly intimate = inject(IntimateService);
  private readonly transloco = inject(TranslocoService);

  readonly partnerName = input('');
  readonly language = input<'pt' | 'es' | 'en'>('pt');
  readonly back = output<void>();

  protected readonly levels = INTIMATE_LEVELS;
  protected readonly times = TIMES;
  protected readonly kind = signal<CardKind>('dare');
  protected readonly level = signal<IntimateLevel>(2);
  protected readonly text = signal('');
  protected readonly seconds = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);

  protected readonly mine = computed(() => [...this.intimate.myCards()].sort((a, b) => a.level - b.level || a.text.pt.localeCompare(b.text.pt)));
  protected readonly theirs = this.intimate.theirCards;
  protected readonly canSave = computed(() => this.text().trim().length >= 3 && !this.busy());

  constructor() {
    addIcons({ chatbubbleEllipses, chevronBack, flame, flash, timerOutline, trashOutline });
  }

  protected time(seconds: number | null): string {
    return seconds ? formatSeconds(seconds) : this.transloco.translate('intimate.cards.noTime');
  }

  protected flames(level: number): unknown[] {
    return Array.from({ length: level });
  }

  protected async save(): Promise<void> {
    if (!this.canSave()) return;
    this.busy.set(true);
    this.message.set(null);
    try {
      await this.intimate.addCard(this.kind(), this.level(), this.text().trim(), this.kind() === 'dare' ? this.seconds() : null);
      this.text.set('');
      this.seconds.set(null);
      this.message.set(this.transloco.translate('intimate.cards.saved', { name: this.partnerName() }));
      navigator.vibrate?.(20);
    } catch {
      this.message.set(this.transloco.translate('intimate.pin.failed'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(id: string): Promise<void> {
    if (!confirm(this.transloco.translate('intimate.cards.deleteConfirm'))) return;
    await this.intimate.deleteCard(id).catch(() => this.message.set(this.transloco.translate('intimate.pin.failed')));
  }
}
