import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { GuideService } from './guide.service';

/** Só deixa passar quem tem sessão; os outros vão para o ecrã de entrada. A conta do guia vai sempre para o guia. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const guide = inject(GuideService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.session()) return router.createUrlTree(['/login']);
  return (await guide.isGuide()) ? router.createUrlTree(['/guide']) : true;
};

/** O guia é só para a conta do guia; as outras voltam à app. */
export const guideGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const guide = inject(GuideService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.session()) return router.createUrlTree(['/login']);
  return (await guide.isGuide()) ? true : router.createUrlTree(['/home']);
};

/** O ecrã de entrada não faz sentido para quem já entrou. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.session() ? router.createUrlTree(['/home']) : true;
};
