import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { RankingsPage } from './pages/rankings-page';
import { StatsPage } from './pages/stats-page';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  async function open(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return harness.routeNativeElement as HTMLElement;
  }

  it('should render the statistics page on /stats', async () => {
    const page = await open('/stats');

    expect(page.querySelector('h1')?.textContent).toBe('Statystyki');
    expect(page.querySelector('p')?.textContent?.trim()).toBeTruthy();
  });

  it('should render the rankings page on /rankings', async () => {
    const page = await open('/rankings');

    expect(page.querySelector('h1')?.textContent).toBe('Rankingi');
    expect(page.querySelector('p')?.textContent?.trim()).toBeTruthy();
  });

  it('should load both views on demand, so the map does not pay for them', () => {
    // The build splits every loadComponent into its own chunk; a plain `component` would not.
    const lazy = routes.filter((route) => route.loadComponent).map((route) => route.path);

    expect(lazy).toEqual(['stats', 'rankings']);
  });

  it('should keep showing only the map on the empty path', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');

    expect(harness.routeNativeElement).toBeNull();
  });
});
