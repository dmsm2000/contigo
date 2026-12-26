import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { inTab, TABS } from './core/tabs.logic';
import { authGuard, guestGuard, guideGuard } from './core/guards';

/** Os quatro separadores da barra de baixo. */
const TAB_ROUTES: Routes = [
  { path: 'home', loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage) },
  { path: 'map', loadComponent: () => import('./pages/map/map.page').then((m) => m.MapPage) },
  { path: 'availability', loadComponent: () => import('./pages/dates/dates.page').then((m) => m.DatesPage) },
  { path: 'us', loadComponent: () => import('./pages/us/us.page').then((m) => m.UsPage) },
];

/** Os ecrãs que se abrem a partir de um separador. */
const DETAIL_ROUTES: Routes = [
  { path: 'trips', loadComponent: () => import('./pages/trips/trips.page').then((m) => m.TripsPage) },
  { path: 'expenses', loadComponent: () => import('./pages/expenses/expenses.page').then((m) => m.ExpensesPage) },
  { path: 'house', loadComponent: () => import('./pages/house/house.page').then((m) => m.HousePage) },
  { path: 'wishlist', loadComponent: () => import('./pages/wishlist/wishlist.page').then((m) => m.WishlistPage) },
  { path: 'vouchers', loadComponent: () => import('./pages/vouchers/vouchers.page').then((m) => m.VouchersPage) },
  { path: 'tasks', loadComponent: () => import('./pages/tasks/tasks.page').then((m) => m.TasksPage) },
  { path: 'settings', loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage) },
  { path: 'activity', loadComponent: () => import('./pages/activity/activity.page').then((m) => m.ActivityPage) },
];

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    // A conta do guia (só para o puzzle) vive aqui, fora da app dos dois.
    path: 'guide',
    canActivate: [guideGuard],
    loadComponent: () => import('./pages/guide/guide.page').then((m) => m.GuidePage),
  },
  {
    // O modo Quarto: fora das barras da app, com outra cara, atrás de um PIN. Entra-se carregando sem largar no logótipo.
    path: 'quarto',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/intimate/intimate.page').then((m) => m.IntimatePage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell.page').then((m) => m.ShellPage),
    children: [
      ...TAB_ROUTES,
      // Os ecrãs de detalhe vivem dentro do separador de onde se abriram ("/us/vouchers"): assim entram a deslizar por cima
      // dele e o separador continua aceso, como numa app nativa. "/vouchers" sozinho vai para o separador em que se está.
      ...TABS.flatMap((tab) => DETAIL_ROUTES.map((detail) => ({ ...detail, path: `${tab}/${detail.path}` }))),
      ...DETAIL_ROUTES.map((detail) => ({ path: detail.path, redirectTo: () => inTab(inject(Router).url, detail.path!) })),
      // As Ideias passaram a Tarefas: as ligações antigas (avisos já enviados) vão para o quadro.
      ...TABS.map((tab) => ({ path: `${tab}/ideas`, redirectTo: `/${tab}/tasks` })),
      { path: 'ideas', redirectTo: () => inTab(inject(Router).url, 'tasks') },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: '' },
];
