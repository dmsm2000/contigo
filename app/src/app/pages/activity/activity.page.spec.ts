import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityService } from '../../core/activity.service';
import { AuthService } from '../../core/auth.service';
import { LanguageService } from '../../core/language.service';
import { ProfileService } from '../../core/profile.service';
import { TripsService } from '../../core/trips.service';
import { TripFlowService } from '../../features/trips/trip-flow.service';
import { ActivityPage } from './activity.page';

describe('ActivityPage: avisos no telemóvel', () => {
  const close = vi.fn();
  const items = signal<unknown[]>([]);

  beforeEach(() => {
    close.mockClear();
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { getRegistration: async () => ({ getNotifications: async () => [{ close }] }) },
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivityService, useValue: { items, entries: signal([]), loaded: signal(false), readAt: signal(null) } },
        ...[AuthService, ProfileService, TripsService, TripFlowService, Router, TranslocoService, LanguageService].map(
          (provide) => ({ provide, useValue: {} }),
        ),
      ],
    });
  });

  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>)['serviceWorker'];
  });

  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it('abrir o sininho fecha os avisos, também ao voltar a um ecrã guardado', async () => {
    const page = TestBed.runInInjectionContext(() => new ActivityPage());
    page.ionViewWillEnter();
    await settle();
    expect(close).toHaveBeenCalled();

    page.ionViewDidLeave();
    close.mockClear();
    page.ionViewWillEnter();
    await settle();
    expect(close).toHaveBeenCalled();
  });

  it('com o ecrã escondido, um aviso novo fica no telemóvel', async () => {
    const page = TestBed.runInInjectionContext(() => new ActivityPage());
    TestBed.tick();
    await settle();
    page.ionViewDidLeave();
    close.mockClear();

    items.set([{}]);
    TestBed.tick();
    await settle();
    expect(close).not.toHaveBeenCalled();
  });
});
