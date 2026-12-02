import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronForwardOutline, ticketOutline } from 'ionicons/icons';
import { todayIso } from '../../core/availability.logic';
import { ProfileService } from '../../core/profile.service';
import { heldBy } from '../../core/vouchers.logic';
import { VouchersService } from '../../core/vouchers.service';
import { AvatarComponent } from '../profile/avatar.component';

/** O cartão dos vales no Início: quantos vales cada um tem para usar, com os emojis, e os pedidos à espera. */
@Component({
  selector: 'app-vouchers-card',
  imports: [AvatarComponent, IonIcon, RouterLink, TranslocoPipe],
  templateUrl: './vouchers-card.component.html',
  styleUrl: './vouchers-card.component.scss',
})
export class VouchersCardComponent {
  private readonly profile = inject(ProfileService);
  protected readonly vouchers = inject(VouchersService);

  /** Os vales que cada um tem para usar: eu primeiro, depois o outro. */
  protected readonly voucherRows = computed(() => {
    const me = this.profile.profile()?.id;
    const today = todayIso();
    return [...this.profile.people()]
      .sort((a, b) => Number(b.id === me) - Number(a.id === me))
      .map((person) => ({ person, isMe: person.id === me, held: heldBy(this.vouchers.items(), person.id, today) }));
  });

  constructor() {
    addIcons({ chevronForwardOutline, ticketOutline });
  }
}
