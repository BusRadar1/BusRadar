import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon, IconName } from '../icon/icon';

interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly icon: IconName;
}

// Interface language is Polish (ADR-006). The stats and rankings routes arrive with #70; until
// then the unknown-path redirect in app.routes.ts sends both back to the map.
const ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Mapa', icon: 'map' },
  { path: '/stats', label: 'Statystyki', icon: 'chart-column' },
  { path: '/rankings', label: 'Rankingi', icon: 'trophy' },
];

/**
 * The main navigation: a bottom bar on a phone, within reach of the thumb, and a top bar with the
 * app name from 768 px (ADR-006). The difference is only in nav-bar.css.
 *
 * The bar is always visible, over the map and over open views, and it keeps a place for the
 * account entry that stays empty until login moves into it.
 */
@Component({
  selector: 'app-nav-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RouterLink, RouterLinkActive],
  templateUrl: './nav-bar.html',
  styleUrl: './nav-bar.css',
})
export class NavBar {
  protected readonly items = ITEMS;

  /**
   * What makes an item the current page: the path alone. `exact: true` would compare the whole
   * URL, so the line filter in `?lines=8` would take the highlight off Mapa.
   */
  protected readonly activeOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
