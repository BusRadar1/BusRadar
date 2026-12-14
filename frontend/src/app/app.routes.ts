import { Routes } from '@angular/router';

// The map is not a route: the app shell keeps it mounted, and routed views open on top of it.
export const routes: Routes = [
  { path: '', pathMatch: 'full', children: [] },
  { path: '**', redirectTo: '' },
];
