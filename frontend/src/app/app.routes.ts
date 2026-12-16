import { Routes } from '@angular/router';

// The map is not a route: the app shell keeps it mounted, and routed views open on top of it.
// The views are loaded on demand, so opening the map does not download them.
export const routes: Routes = [
  { path: '', pathMatch: 'full', children: [] },
  {
    path: 'stats',
    loadComponent: () => import('./pages/stats-page').then((m) => m.StatsPage),
  },
  {
    path: 'rankings',
    loadComponent: () => import('./pages/rankings-page').then((m) => m.RankingsPage),
  },
  { path: '**', redirectTo: '' },
];
