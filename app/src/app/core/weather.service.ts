import { Injectable, signal } from '@angular/core';
import { City, parseWeather, Weather, WEATHER_REFRESH_MS, weatherUrl } from './weather.logic';

const STORAGE_KEY = 'contigo.weather';

/**
 * O tempo agora no Porto e em Madrid, de um serviço gratuito e sem conta (Open-Meteo). Só lhe vai o centro da cidade.
 * Pergunta-se de 15 em 15 minutos (é quando o serviço atualiza) e quando a app volta ao primeiro plano; o último fica
 * guardado no telemóvel, para aparecer logo ao abrir.
 */
@Injectable({ providedIn: 'root' })
export class WeatherService {
  readonly byCity = signal<Partial<Record<City, Weather>>>(this.read());
  private readonly watched = new Set<City>();
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Começa a seguir o tempo de uma cidade (a do outro). */
  watch(city: City): void {
    if (this.watched.has(city)) return;
    this.watched.add(city);
    void this.refresh(city);
    if (!this.timer) {
      this.timer = setInterval(() => this.refreshAll(), WEATHER_REFRESH_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.refreshAll(true);
      });
    }
  }

  private refreshAll(onlyIfStale = false): void {
    for (const city of this.watched) {
      const last = this.byCity()[city];
      if (onlyIfStale && last && Date.now() - last.fetchedAt < WEATHER_REFRESH_MS) continue;
      void this.refresh(city);
    }
  }

  private async refresh(city: City): Promise<void> {
    try {
      const response = await fetch(weatherUrl(city));
      if (!response.ok) return;
      const weather = parseWeather(await response.json(), Date.now());
      if (!weather) return;
      this.byCity.update((all) => ({ ...all, [city]: weather }));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.byCity()));
      } catch {
        // Sem armazenamento: só vale enquanto a app está aberta.
      }
    } catch {
      // Sem rede: fica o último que se tinha (até 3 horas).
    }
  }

  private read(): Partial<Record<City, Weather>> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
    } catch {
      return {};
    }
  }
}
