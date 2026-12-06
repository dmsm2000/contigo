import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { City, cityTime, formatTemp, isFresh, weatherEmoji, weatherKind } from '../../core/weather.logic';
import { WeatherService } from '../../core/weather.service';

/** "18:30 · ☁️ 9° · nublado": a hora e o tempo agora na cidade do outro. A hora anda sozinha, o tempo de 15 em 15 min. */
@Component({
  selector: 'app-partner-day',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    <span class="day">
      <span class="time">{{ time() }}</span>
      @if (weather(); as w) {
        <span class="sep" aria-hidden="true">·</span>
        <span class="emoji" aria-hidden="true">{{ emoji() }}</span>
        <span class="temp">{{ temp() }}</span>
        <span class="sep" aria-hidden="true">·</span>
        <span class="label">{{ 'weather.' + kind() | transloco }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: block;
    }
    .day {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      font-size: 13px;
      color: var(--ct-mu);
    }
    .time,
    .temp {
      font-weight: 700;
      color: var(--ct-tx);
      font-variant-numeric: tabular-nums;
    }
    .emoji {
      font-size: 15px;
    }
  `,
})
export class PartnerDayComponent {
  /** A cidade do outro. */
  readonly city = input.required<City>();

  private readonly weatherService = inject(WeatherService);
  private readonly now = signal(new Date());

  protected readonly time = computed(() => cityTime(this.city(), this.now()));
  protected readonly weather = computed(() => {
    const w = this.weatherService.byCity()[this.city()];
    return w && isFresh(w, this.now().getTime()) ? w : null;
  });
  protected readonly emoji = computed(() => (this.weather() ? weatherEmoji(this.weather()!) : ''));
  protected readonly temp = computed(() => (this.weather() ? formatTemp(this.weather()!.tempC) : ''));
  protected readonly kind = computed(() => weatherKind(this.weather()?.code ?? 3));

  constructor() {
    effect(() => this.weatherService.watch(this.city()));
    // A hora muda ao minuto: acerta-se no início de cada minuto.
    const tick = () => {
      this.now.set(new Date());
      setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
  }
}
