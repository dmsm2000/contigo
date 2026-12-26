import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ExpensesService } from '../../core/expenses.service';
import { HouseService } from '../../core/house.service';
import { LanguageService } from '../../core/language.service';
import { formatCost } from '../../core/trips.logic';
import { CocoLevelComponent } from '../coco/coco-level.component';
import { PalmComponent } from './palm.component';

/**
 * Os dois mealheiros num só cartão, no Início: o Coco (viagens) e o Coqueiro (casa), cada metade a abrir o seu ecrã.
 * Um por cima do outro quando o cartão é estreito, lado a lado quando ocupa a largura toda.
 */
@Component({
  selector: 'app-pots-card',
  imports: [CocoLevelComponent, PalmComponent, RouterLink, TranslocoPipe],
  templateUrl: './pots-card.component.html',
  styleUrl: './pots-card.component.scss',
})
export class PotsCardComponent {
  protected readonly expenses = inject(ExpensesService);
  protected readonly house = inject(HouseService);
  private readonly language = inject(LanguageService).language;

  /** O coco com sinal ("+140 €"): tudo o que têm para gastar agora. */
  protected readonly cocoText = computed(() => {
    const { amount } = this.expenses.coco();
    return `${amount < 0 ? '−' : '+'}${formatCost(Math.abs(amount), this.language())}`;
  });

  protected readonly spentText = computed(() => formatCost(this.expenses.coco().spentThisMonth, this.language()));
  /** A parte do que havia para este mês que já se gastou (0 a 1). */
  protected readonly spentShare = computed(() => {
    const { available, spentThisMonth } = this.expenses.coco();
    const total = spentThisMonth + Math.max(0, available);
    return total > 0 ? Math.min(1, spentThisMonth / total) : 0;
  });

  /** Em euros certos, para caber; os cêntimos veem-se no ecrã do Coqueiro. Nunca arredonda para cima. */
  protected readonly houseText = computed(() => formatCost(Math.floor(this.house.total()), this.language()));
  protected readonly goalText = computed(() => formatCost(this.house.goal() ?? 0, this.language()));
}
