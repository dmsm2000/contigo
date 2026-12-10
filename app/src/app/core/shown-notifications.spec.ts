import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeShownNotifications } from './shown-notifications';

function stubServiceWorker(getRegistration: () => Promise<unknown>): void {
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration } });
}

describe('closeShownNotifications', () => {
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>)['serviceWorker'];
  });

  it('fecha todos os avisos que estão à mostra', async () => {
    const shown = [{ close: vi.fn() }, { close: vi.fn() }];
    const getNotifications = vi.fn().mockResolvedValue(shown);
    stubServiceWorker(async () => ({ getNotifications }));

    await closeShownNotifications();

    expect(getNotifications).toHaveBeenCalledWith(undefined);
    shown.forEach((notification) => expect(notification.close).toHaveBeenCalled());
  });

  it('com um assunto, só pede os desse', async () => {
    const getNotifications = vi.fn().mockResolvedValue([]);
    stubServiceWorker(async () => ({ getNotifications }));

    await closeShownNotifications('moment_added');

    expect(getNotifications).toHaveBeenCalledWith({ tag: 'moment_added' });
  });

  it('sem service worker, ou se o browser recusar, não rebenta', async () => {
    stubServiceWorker(async () => undefined);
    await expect(closeShownNotifications()).resolves.toBeUndefined();

    stubServiceWorker(() => Promise.reject(new Error('negado')));
    await expect(closeShownNotifications()).resolves.toBeUndefined();
  });
});
