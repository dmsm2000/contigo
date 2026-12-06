import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { City, cityTime, formatTemp, isFresh, weatherEmoji, WeatherKind, weatherKind } from '../../core/weather.logic';
import { WeatherService } from '../../core/weather.service';
import { AvatarComponent } from './avatar.component';

/** As cores do cartão, pelo céu de agora: de dia e de noite. */
const SKY: Record<WeatherKind, { day: string; night: string }> = {
  clear: { day: 'linear-gradient(160deg, #2f80ed, #56ccf2)', night: 'linear-gradient(160deg, #0f1c3f, #2b3f73)' },
  mostlyClear: { day: 'linear-gradient(160deg, #3a86e0, #7cc4ef)', night: 'linear-gradient(160deg, #13224a, #34497c)' },
  partlyCloudy: { day: 'linear-gradient(160deg, #4f7fb3, #8fb3d6)', night: 'linear-gradient(160deg, #1b2747, #3c4c72)' },
  cloudy: { day: 'linear-gradient(160deg, #5b6f86, #8fa3b8)', night: 'linear-gradient(160deg, #222b3c, #46536a)' },
  fog: { day: 'linear-gradient(160deg, #6b7b8c, #a3aebb)', night: 'linear-gradient(160deg, #2a313c, #4f5866)' },
  drizzle: { day: 'linear-gradient(160deg, #4b6584, #7f97b2)', night: 'linear-gradient(160deg, #1f2a3c, #3f5068)' },
  rain: { day: 'linear-gradient(160deg, #3d5574, #6a83a1)', night: 'linear-gradient(160deg, #1a2436, #364760)' },
  showers: { day: 'linear-gradient(160deg, #46617f, #7a93ae)', night: 'linear-gradient(160deg, #1c2739, #3a4b64)' },
  snow: { day: 'linear-gradient(160deg, #7f9fb8, #b9cde0)', night: 'linear-gradient(160deg, #2d3b52, #55698a)' },
  storm: { day: 'linear-gradient(160deg, #2c3e50, #4b5f73)', night: 'linear-gradient(160deg, #161f2b, #33414f)' },
};

/** "Madrid agora": a hora e o tempo na cidade do outro, num cartão pequeno com as cores do céu de lá. */
@Component({
  selector: 'app-partner-weather',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, AvatarComponent],
  template: `
    <a class="sky" routerLink="/us" [style.background]="background()">
      <span class="top">
        <span class="city">{{ 'us.homes.' + city() | transloco }}</span>
        <app-avatar [userId]="userId()" [size]="24" />
      </span>
      <span class="time">{{ time() }}</span>
      @if (weather(); as w) {
        <span class="now">
          <span class="emoji" aria-hidden="true">{{ emoji() }}</span>
          <span class="temp">{{ temp() }}</span>
        </span>
        <span class="label">{{ 'weather.' + kind() | transloco }}</span>
      } @else {
        <span class="label">{{ 'weather.now' | transloco }}</span>
      }
    </a>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .sky {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      box-sizing: border-box;
      padding: 16px 16px 14px;
      border-radius: 28px;
      overflow: hidden;
      color: #ffffff;
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
      transition:
        transform var(--ct-dur-fast, 120ms) var(--ct-ease),
        background 600ms ease;
    }
    .sky:active {
      transform: scale(0.98);
    }
    .sky:focus-visible {
      outline: 2px solid var(--ct-ac);
      outline-offset: 2px;
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .city {
      font-size: 14px;
      font-weight: 700;
      opacity: 0.9;
    }
    .time {
      margin-top: 10px;
      font: 700 38px/1 var(--ct-font-display);
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
    }
    .now {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: auto;
      padding-top: 10px;
    }
    .emoji {
      font-size: 24px;
      line-height: 1;
    }
    .temp {
      font-size: 22px;
      font-weight: 700;
    }
    .label {
      margin-top: 2px;
      font-size: 13px;
      opacity: 0.85;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
})
export class PartnerWeatherComponent {
  /** A cidade do outro e quem é (para a fotografia). */
  readonly city = input.required<City>();
  readonly userId = input.required<string>();

  private readonly weatherService = inject(WeatherService);
  private readonly now = signal(new Date());

  protected readonly time = computed(() => cityTime(this.city(), this.now()));
  protected readonly weather = computed(() => {
    const w = this.weatherService.byCity()[this.city()];
    return w && isFresh(w, this.now().getTime()) ? w : null;
  });
  protected readonly kind = computed(() => weatherKind(this.weather()?.code ?? 3));
  protected readonly emoji = computed(() => (this.weather() ? weatherEmoji(this.weather()!) : ''));
  protected readonly temp = computed(() => (this.weather() ? formatTemp(this.weather()!.tempC) : ''));
  /** Sem tempo (ainda a chegar), as cores de um céu nublado, de dia ou de noite pela hora de lá. */
  protected readonly background = computed(() => {
    const w = this.weather();
    const hour = Number(this.time().slice(0, 2));
    const isDay = w ? w.isDay : hour >= 7 && hour < 19;
    const pair = SKY[this.kind()];
    return isDay ? pair.day : pair.night;
  });

  constructor() {
    effect(() => this.weatherService.watch(this.city()));
    const tick = () => {
      this.now.set(new Date());
      setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
  }
}
