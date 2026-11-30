import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { authGuard, guideGuard } from './guards';
import { GuideService } from './guide.service';

function setup(session: boolean, guide: boolean) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { ready: Promise.resolve(), session: () => (session ? {} : null) } },
      { provide: GuideService, useValue: { isGuide: () => Promise.resolve(guide) } },
      { provide: Router, useValue: { createUrlTree: (commands: string[]) => ({ url: commands.join('/') }) as unknown as UrlTree } },
    ],
  });
}

const run = (guard: typeof authGuard) => TestBed.runInInjectionContext(() => guard({} as never, {} as never)) as Promise<boolean | { url: string }>;

describe('guardas da conta do guia', () => {
  it('a app dos dois: sem sessão vai para a entrada, a conta do guia vai para o guia, as outras passam', async () => {
    setup(false, false);
    expect(await run(authGuard)).toEqual({ url: '/login' });
    setup(true, true);
    expect(await run(authGuard)).toEqual({ url: '/guide' });
    setup(true, false);
    expect(await run(authGuard)).toBe(true);
  });

  it('o guia: só a conta do guia entra; as outras voltam à app', async () => {
    setup(true, true);
    expect(await run(guideGuard)).toBe(true);
    setup(true, false);
    expect(await run(guideGuard)).toEqual({ url: '/home' });
    setup(false, false);
    expect(await run(guideGuard)).toEqual({ url: '/login' });
  });
});
