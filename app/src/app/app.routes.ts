import { Routes } from '@angular/router';
import { authGuard, guestGuard, guideGuard } from './core/guards';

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
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell.page').then((m) => m.ShellPage),
    children: [
      { path: 'home', loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage) },
      { path: 'trips', loadComponent: () => import('./pages/trips/trips.page').then((m) => m.TripsPage) },
      { path: 'expenses', loadComponent: () => import('./pages/expenses/expenses.page').then((m) => m.ExpensesPage) },
      { path: 'map', loadComponent: () => import('./pages/map/map.page').then((m) => m.MapPage) },
      { path: 'wishlist', loadComponent: () => import('./pages/wishlist/wishlist.page').then((m) => m.WishlistPage) },
      { path: 'vouchers', loadComponent: () => import('./pages/vouchers/vouchers.page').then((m) => m.VouchersPage) },
      { path: 'ideas', loadComponent: () => import('./pages/ideas/ideas.page').then((m) => m.IdeasPage) },
      { path: 'availability', loadComponent: () => import('./pages/dates/dates.page').then((m) => m.DatesPage) },
      { path: 'settings', loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage) },
      { path: 'activity', loadComponent: () => import('./pages/activity/activity.page').then((m) => m.ActivityPage) },
      { path: 'us', loadComponent: () => import('./pages/us/us.page').then((m) => m.UsPage) },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: '' },
];
