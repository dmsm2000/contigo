import { describe, expect, it } from 'vitest';
import { PushEnvironment, pushState, shouldPromptPush, toggleTopic } from './push.logic';

const env = (over: Partial<PushEnvironment> = {}): PushEnvironment => ({
  serviceWorker: true,
  hasNotifications: true,
  permission: 'default',
  standalone: true,
  ios: true,
  subscribed: false,
  ...over,
});

describe('pushState', () => {
  it('pode ligar quando ainda não pediu', () => {
    expect(pushState(env())).toBe('off');
  });
  it('está ligado quando tem permissão e subscrição', () => {
    expect(pushState(env({ permission: 'granted', subscribed: true }))).toBe('on');
  });
  it('uma subscrição sem permissão (apagada nos Ajustes) não conta como ligado', () => {
    expect(pushState(env({ permission: 'granted', subscribed: false }))).toBe('off');
  });
  it('recusado nos Ajustes do telemóvel', () => {
    expect(pushState(env({ permission: 'denied' }))).toBe('blocked');
  });
  it('no iPhone fora da app instalada, pede para instalar', () => {
    expect(pushState(env({ standalone: false, hasNotifications: false }))).toBe('needsInstall');
    expect(pushState(env({ standalone: false }))).toBe('needsInstall');
  });
  it('em desenvolvimento (sem service worker) ou num navegador que não sabe, não há avisos', () => {
    expect(pushState(env({ serviceWorker: false, ios: false }))).toBe('unsupported');
    expect(pushState(env({ hasNotifications: false, ios: false }))).toBe('unsupported');
  });
});

describe('toggleTopic', () => {
  it('liga e desliga um assunto sem repetir', () => {
    expect(toggleTopic(['vouchers'], 'meetings', true)).toEqual(['vouchers', 'meetings']);
    expect(toggleTopic(['vouchers', 'meetings'], 'vouchers', false)).toEqual(['meetings']);
    expect(toggleTopic(['vouchers'], 'vouchers', true)).toEqual(['vouchers']);
  });
});

describe('shouldPromptPush', () => {
  it('convida quando se pode ativar e ainda não se escondeu', () => {
    expect(shouldPromptPush('off', null, 1000)).toBe(true);
  });
  it('não convida enquanto estiver escondido, e volta depois', () => {
    expect(shouldPromptPush('off', 5000, 1000)).toBe(false);
    expect(shouldPromptPush('off', 5000, 5000)).toBe(true);
  });
  it('não convida se já está ligado, bloqueado ou não suportado', () => {
    for (const state of ['on', 'blocked', 'needsInstall', 'unsupported'] as const) expect(shouldPromptPush(state, null, 1000)).toBe(false);
  });
});
