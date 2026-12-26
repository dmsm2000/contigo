import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, play } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { isOnline, Moment, shortAgo, unreadReplies, unseenFirst, viewOf } from '../../core/moments.logic';
import { MomentsService } from '../../core/moments.service';
import { ProfileService } from '../../core/profile.service';
import { AvatarComponent } from '../profile/avatar.component';
import { MomentsFlowService } from './moments-flow.service';

/**
 * A barra do topo do Início: partilhar um momento, o outro (está cá agora, ou há quanto tempo esteve), um círculo por cada
 * momento do outro e, no fim, os meus. Tocar num momento abre esse e segue para os seguintes, pela ordem da barra.
 */
@Component({
  selector: 'app-moments-bar',
  imports: [AvatarComponent, IonIcon, RouterLink, TranslocoPipe],
  templateUrl: './moments-bar.component.html',
  styleUrl: './moments-bar.component.scss',
})
export class MomentsBarComponent {
  protected readonly moments = inject(MomentsService);
  protected readonly flow = inject(MomentsFlowService);
  protected readonly profile = inject(ProfileService);
  protected readonly me = inject(AuthService).userId;
  private readonly now = signal(Date.now());

  protected readonly online = computed(() => isOnline(this.profile.partner()?.last_seen_at ?? null, this.now()));
  protected readonly seen = computed(() => {
    const at = this.profile.partner()?.last_seen_at;
    return at ? shortAgo(at, this.now()) : null;
  });

  protected readonly bubbles = computed(() =>
    unseenFirst(this.moments.theirs(), this.moments.views(), this.me()).map((moment) => ({
      moment,
      thumb: this.moments.thumbUrl(moment),
      fresh: !viewOf(this.moments.views(), moment.id, this.me()),
      ago: shortAgo(moment.createdAt, this.now()),
      replies: this.unread([moment]),
    })),
  );
  protected readonly mine = computed(() => {
    const list = this.moments.mine();
    const last = list.at(-1);
    return last ? { list, thumb: this.moments.thumbUrl(last), replies: this.unread(list) } : null;
  });

  constructor() {
    addIcons({ add, play });
    // "Online agora" só é verdade se for fresco: lê-se ao abrir e de minuto a minuto, enquanto a app está à vista.
    const refresh = () => {
      this.now.set(Date.now());
      if (document.visibilityState === 'visible') void this.profile.refreshPeople();
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    });
  }

  protected open(moment: Moment): void {
    void this.flow.view(moment.createdBy, this.bubbles().map((bubble) => bubble.moment.id), moment.id);
  }

  /** Os meus abrem no primeiro com respostas por ler; senão, no início. */
  protected openMine(list: readonly Moment[]): void {
    const first = list.find((moment) => this.unread([moment])) ?? list[0];
    void this.flow.view(first.createdBy, list.map((moment) => moment.id), first.id);
  }

  private unread(list: readonly Moment[]): number {
    return list.reduce((sum, moment) => sum + unreadReplies(this.moments.replies(), moment.id, this.me(), this.moments.repliesRead()[moment.id]), 0);
  }
}
