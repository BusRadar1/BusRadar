import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LineFilterStore } from './line-filter-store';
import type { Vehicle } from './vehicle';

function vehicle(line: string, vehicleId: number): Vehicle {
  return {
    vehicleId,
    vehicleCode: String(2000 + vehicleId),
    line,
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 35,
    readAt: '2026-11-08T17:16:32Z',
  };
}

describe('LineFilterStore', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    router = TestBed.inject(Router);
  });

  /** Opens the map at the given URL and reads the store as the app would after a reload. */
  async function openAt(url: string): Promise<LineFilterStore> {
    await router.navigateByUrl(url);
    return TestBed.inject(LineFilterStore);
  }

  // The store writes the parameter through the router, which finishes after the current task.
  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  it('should start with no filter', async () => {
    const store = await openAt('/');

    expect(store.selected()).toEqual([]);
    expect(store.count()).toBe(0);
  });

  it('should read the selection out of the URL, so a link and a reload keep it', async () => {
    const store = await openAt('/?lines=8,122');

    expect(store.selected()).toEqual(['8', '122']);
    expect(store.count()).toBe(2);
    expect(store.isSelected('8')).toBe(true);
    expect(store.isSelected('9')).toBe(false);
  });

  it('should follow the URL when the user goes back or pastes another link', async () => {
    const store = await openAt('/?lines=8');

    await router.navigateByUrl('/?lines=122');

    expect(store.selected()).toEqual(['122']);
  });

  it('should write a selected line into the URL', async () => {
    const store = await openAt('/');

    store.toggle('122');
    store.toggle('8');
    await settle();

    expect(store.selected()).toEqual(['8', '122']);
    expect(router.url).toBe('/?lines=8,122');
  });

  it('should take a line out again when it is toggled twice', async () => {
    const store = await openAt('/?lines=8,122');

    store.toggle('8');
    await settle();

    expect(store.selected()).toEqual(['122']);
    expect(router.url).toBe('/?lines=122');
  });

  it('should drop the parameter when the filter is cleared', async () => {
    const store = await openAt('/?lines=8,122');

    store.clear();
    await settle();

    expect(store.selected()).toEqual([]);
    expect(router.url).toBe('/');
  });

  it('should keep the other query parameters when it writes its own', async () => {
    const store = await openAt('/?zoom=14');

    store.toggle('8');
    await settle();

    expect(router.url).toBe('/?zoom=14&lines=8');
  });

  it('should offer the lines that are on the map, trams and buses apart', async () => {
    const store = await openAt('/');

    store.setVehiclesOnMap([
      vehicle('122', 1),
      vehicle('8', 2),
      vehicle('122', 3),
      vehicle('2', 4),
    ]);

    expect(store.groups()).toEqual({ trams: ['2', '8'], buses: ['122'] });
  });

  it('should also offer a selected line that is not out, so it can be unticked', async () => {
    const store = await openAt('/?lines=999');

    store.setVehiclesOnMap([vehicle('8', 1)]);

    expect(store.groups()).toEqual({ trams: ['8'], buses: ['999'] });
  });
});
