import { describe, expect, it } from 'vitest';
import { inTab, parentOf, tabOf } from './tabs.logic';

describe('separadores', () => {
  it('sabe em que separador está uma morada', () => {
    expect(tabOf('/us/vouchers?x=1')).toBe('us');
    expect(tabOf('/home')).toBe('home');
    expect(tabOf('/vouchers')).toBeNull();
    expect(tabOf('/')).toBeNull();
  });
  it('abre os detalhes dentro do separador em que se está', () => {
    expect(inTab('/home', 'vouchers')).toBe('/home/vouchers');
    expect(inTab('/us/settings', 'expenses')).toBe('/us/expenses');
    expect(inTab('/map?place=3', 'wishlist')).toBe('/map/wishlist');
  });
  it('sem separador (um link direto), usa o "Nós"', () => {
    expect(inTab('/', 'activity')).toBe('/us/activity');
    expect(inTab('/login', 'trips')).toBe('/us/trips');
  });
  it('a seta de um detalhe aberto diretamente volta à raiz do separador', () => {
    expect(parentOf('/us/vouchers')).toBe('/us');
    expect(parentOf('/home/trips?trip=1')).toBe('/home');
    expect(parentOf('/home')).toBeNull();
  });
});
