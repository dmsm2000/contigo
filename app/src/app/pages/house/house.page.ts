import { Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { chevronBackOutline, waterOutline } from 'ionicons/icons';
import { AuthService } from '../../core/auth.service';
import { houseByPerson } from '../../core/house.logic';
import { HouseService } from '../../core/house.service';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';
import { formatCost } from '../../core/trips.logic';
import { PalmComponent } from '../../features/house/palm.component';
import { AvatarComponent } from '../../features/profile/avatar.component';
import { TripFlowService } from '../../features/trips/trip-flow.service';
import { BackDirective } from '../../shared/back.directive';

/** Quantos movimentos se veem antes do "Ver todos". */
const SHOWN = 8;

/** O Coqueiro: o mealheiro dos dois para a casa. */
@Component({
  selector: 'app-house',
  imports: [BackDirective, IonContent, IonIcon, TranslocoPipe, AvatarComponent, PalmComponent],
  templateUrl: './house.page.html',
  styleUrl: './house.page.scss',
})
export class HousePage {
  protected readonly house = inject(HouseService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileService);
  private readonly flow = inject(TripFlowService);
  private readonly language = inject(LanguageService).language;

  protected readonly progress = this.house.progress;
  protected readonly showAll = signal(false);
  protected readonly abs = Math.abs;

  protected readonly people = computed(() => {
    const totals = houseByPerson(this.house.items());
    return this.profile.people().map((person) => ({ id: person.id, mine: this.isMe(person.id), name: this.nameOf(person.id), amount: totals.get(person.id) ?? 0 }));
  });

  protected readonly rows = computed(() => {
    const moves = this.showAll() ? this.house.newest() : this.house.newest().slice(0, SHOWN);
    const day = new Intl.DateTimeFormat(this.language(), { day: 'numeric', month: 'short', year: 'numeric' });
    return moves.map((move) => ({ ...move, mine: this.isMe(move.userId), who: this.nameOf(move.userId), date: day.format(new Date(`${move.madeOn}T12:00:00`)) }));
  });

  constructor() {
    addIcons({ chevronBackOutline, waterOutline });
  }

  protected money(amount: number): string {
    return formatCost(amount, this.language());
  }

  protected openMove(id: string | null = null): void {
    void this.flow.openHouseMove(id);
  }

  protected openGoal(): void {
    void this.flow.openHouseGoal();
  }

  /** O nome, ou vazio: o ecrã escreve então "Tu" ou "o outro" (na página, para não aparecer antes de haver traduções). */
  private nameOf(userId: string | null): string {
    return this.isMe(userId) ? '' : (this.profile.nameOf(userId) ?? '');
  }

  private isMe(userId: string | null): boolean {
    return userId !== null && userId === this.auth.userId();
  }
}
