import { describe, expect, it } from 'vitest';
import { cityTime, formatTemp, isFresh, parseWeather, weatherEmoji, weatherKind, weatherUrl } from './weather.logic';

describe('weatherUrl', () => {
  it('só leva o centro da cidade e o fuso', () => {
    const url = weatherUrl('madrid');
    expect(url).toContain('api.open-meteo.com');
    expect(url).toContain('latitude=40.4168');
    expect(url).toContain('timezone=Europe%2FMadrid');
  });
});

describe('parseWeather', () => {
  it('lê a resposta do serviço', () => {
    expect(parseWeather({ current: { temperature_2m: 8.7, weather_code: 3, is_day: 0 } }, 1000)).toEqual({ tempC: 8.7, code: 3, isDay: false, fetchedAt: 1000 });
  });
  it('recusa o que não é tempo', () => {
    expect(parseWeather(null, 0)).toBeNull();
    expect(parseWeather({ current: { temperature_2m: 'x' } }, 0)).toBeNull();
  });
});

describe('weatherKind e emoji', () => {
  it('traduz os códigos meteorológicos', () => {
    expect(weatherKind(0)).toBe('clear');
    expect(weatherKind(3)).toBe('cloudy');
    expect(weatherKind(45)).toBe('fog');
    expect(weatherKind(53)).toBe('drizzle');
    expect(weatherKind(63)).toBe('rain');
    expect(weatherKind(81)).toBe('showers');
    expect(weatherKind(73)).toBe('snow');
    expect(weatherKind(95)).toBe('storm');
  });
  it('de noite, céu limpo é lua', () => {
    expect(weatherEmoji({ code: 0, isDay: true })).toBe('☀️');
    expect(weatherEmoji({ code: 0, isDay: false })).toBe('🌙');
  });
});

describe('formatTemp e cityTime', () => {
  it('arredonda e nunca diz -0', () => {
    expect(formatTemp(8.7)).toBe('9°');
    expect(formatTemp(-0.3)).toBe('0°');
    expect(formatTemp(-2.6)).toBe('-3°');
  });
  it('a hora no fuso da cidade (Madrid está uma hora à frente do Porto no inverno)', () => {
    const at = new Date('2026-12-06T17:30:00Z');
    expect(cityTime('porto', at)).toBe('17:30');
    expect(cityTime('madrid', at)).toBe('18:30');
  });
  it('um tempo com mais de 3 horas já não se mostra', () => {
    expect(isFresh({ fetchedAt: 0 }, 3 * 3600 * 1000)).toBe(true);
    expect(isFresh({ fetchedAt: 0 }, 3 * 3600 * 1000 + 1)).toBe(false);
  });
});
