// O "dia do outro": a hora e o tempo na cidade dele. Lógica pura (sem rede), para se testar facilmente.

export type City = 'porto' | 'madrid';

/** O centro de cada cidade (é só isto que vai para o serviço do tempo: nada sobre vocês) e o fuso dela. */
export const CITIES: Record<City, { latitude: number; longitude: number; timeZone: string }> = {
  porto: { latitude: 41.1579, longitude: -8.6291, timeZone: 'Europe/Lisbon' },
  madrid: { latitude: 40.4168, longitude: -3.7038, timeZone: 'Europe/Madrid' },
};

/** O serviço atualiza o tempo de 15 em 15 minutos: não vale a pena perguntar mais vezes. */
export const WEATHER_REFRESH_MS = 15 * 60 * 1000;
/** Um tempo com mais de 3 horas (sem rede há muito) já não se mostra. */
export const WEATHER_MAX_AGE_MS = 3 * 3600 * 1000;

export type WeatherKind = 'clear' | 'mostlyClear' | 'partlyCloudy' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'showers' | 'snow' | 'storm';

export interface Weather {
  tempC: number;
  code: number;
  isDay: boolean;
  /** Quando se foi buscar (ms). */
  fetchedAt: number;
}

export function weatherUrl(city: City): string {
  const { latitude, longitude, timeZone } = CITIES[city];
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,weather_code,is_day',
    timezone: timeZone,
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

/** Lê a resposta do serviço; null se não for o que se espera. */
export function parseWeather(raw: unknown, fetchedAt: number): Weather | null {
  const current = (raw as { current?: Record<string, unknown> } | null)?.current;
  if (!current) return null;
  const tempC = Number(current['temperature_2m']);
  const code = Number(current['weather_code']);
  if (!Number.isFinite(tempC) || !Number.isFinite(code)) return null;
  return { tempC, code, isDay: Number(current['is_day']) !== 0, fetchedAt };
}

/** O tipo de tempo a partir do código meteorológico (WMO) que o serviço devolve. */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return 'clear';
  if (code === 1) return 'mostlyClear';
  if (code === 2) return 'partlyCloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 80 && code <= 82) return 'showers';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

const EMOJI: Record<WeatherKind, { day: string; night: string }> = {
  clear: { day: '☀️', night: '🌙' },
  mostlyClear: { day: '🌤️', night: '🌙' },
  partlyCloudy: { day: '⛅', night: '☁️' },
  cloudy: { day: '☁️', night: '☁️' },
  fog: { day: '🌫️', night: '🌫️' },
  drizzle: { day: '🌦️', night: '🌧️' },
  rain: { day: '🌧️', night: '🌧️' },
  showers: { day: '🌦️', night: '🌧️' },
  snow: { day: '❄️', night: '❄️' },
  storm: { day: '⛈️', night: '⛈️' },
};

export function weatherEmoji(weather: Pick<Weather, 'code' | 'isDay'>): string {
  const pair = EMOJI[weatherKind(weather.code)];
  return weather.isDay ? pair.day : pair.night;
}

/** A temperatura arredondada ("9°"; "-2°"; nunca "-0°"). */
export function formatTemp(tempC: number): string {
  const rounded = Math.round(tempC);
  return `${rounded === 0 ? 0 : rounded}°`;
}

/** A hora agora numa cidade ("18:30"), no fuso dela. */
export function cityTime(city: City, now: Date): string {
  return new Intl.DateTimeFormat('pt-PT', { timeZone: CITIES[city].timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
}

/** Ainda vale mostrar este tempo? */
export function isFresh(weather: Pick<Weather, 'fetchedAt'>, now: number): boolean {
  return now - weather.fetchedAt <= WEATHER_MAX_AGE_MS;
}
