import { describe, expect, it } from 'vitest';
import { parseReturnPoint, RETURN_POINT_TTL_MS, restoreSteps } from './return-point.logic';

const NOW = 1_000_000_000;
const raw = (extra: Record<string, unknown> = {}) => JSON.stringify({ path: '/trips', tripId: 't1', at: NOW - 1000, ...extra });

describe('parseReturnPoint', () => {
  it('lê um ponto recente', () => {
    expect(parseReturnPoint(raw(), NOW)).toEqual({ path: '/trips', tripId: 't1', at: NOW - 1000 });
  });

  it('sem viagem aberta, tripId é nulo', () => {
    expect(parseReturnPoint(raw({ tripId: null }), NOW)?.tripId).toBeNull();
  });

  it('ignora o que está vazio, estragado, muito antigo ou com uma página que não é da app', () => {
    expect(parseReturnPoint(null, NOW)).toBeNull();
    expect(parseReturnPoint('{não é json', NOW)).toBeNull();
    expect(parseReturnPoint(raw({ at: NOW - RETURN_POINT_TTL_MS - 1 }), NOW)).toBeNull();
    expect(parseReturnPoint(raw({ path: 'https://outro.site' }), NOW)).toBeNull();
    expect(parseReturnPoint(raw({ at: NOW + 3_600_000 }), NOW)).toBeNull();
  });
});

describe('restoreSteps', () => {
  const point = { path: '/trips', tripId: 't1', at: NOW };

  it('abriu no Início: volta à página e reabre a viagem', () => {
    expect(restoreSteps(point, '/home')).toEqual({ navigate: true, openTripId: 't1' });
  });

  it('já está na página certa: só reabre a viagem', () => {
    expect(restoreSteps(point, '/trips')).toEqual({ navigate: false, openTripId: 't1' });
  });

  it('sem viagem aberta, e já na página certa, não há nada a repor', () => {
    expect(restoreSteps({ ...point, tripId: null }, '/trips')).toBeNull();
    expect(restoreSteps({ path: '/home', tripId: null, at: NOW }, '/home')).toBeNull();
  });

  it('se a pessoa já está noutra página, não se mexe', () => {
    expect(restoreSteps(point, '/expenses')).toBeNull();
  });
});
