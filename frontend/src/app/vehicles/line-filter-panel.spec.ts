import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LineFilterPanel } from './line-filter-panel';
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

const ON_THE_MAP = [
  vehicle('122', 1),
  vehicle('8', 2),
  vehicle('2', 3),
  vehicle('199', 4),
  vehicle('M32', 5),
];

describe('LineFilterPanel', () => {
  let fixture: ComponentFixture<LineFilterPanel>;
  let store: LineFilterStore;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    await TestBed.inject(Router).navigateByUrl('/');
    store = TestBed.inject(LineFilterStore);
    store.setVehiclesOnMap(ON_THE_MAP);
    fixture = TestBed.createComponent(LineFilterPanel);
    await fixture.whenStable();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function groupTitles(): string[] {
    return [...element().querySelectorAll('.group__title')].map((title) =>
      title.textContent!.trim(),
    );
  }

  function lines(): string[] {
    return [...element().querySelectorAll('.line span')].map((line) => line.textContent!.trim());
  }

  function chip(line: string): HTMLInputElement {
    const index = lines().indexOf(line);
    return element().querySelectorAll<HTMLInputElement>('.line__input')[index];
  }

  async function search(text: string): Promise<void> {
    const input = element().querySelector('input[type="search"]') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('should list the lines on the map, trams before buses and in numeric order', async () => {
    expect(groupTitles()).toEqual(['Tramwaje', 'Autobusy']);
    expect(lines()).toEqual(['2', '8', '122', '199', 'M32']);
  });

  it('should narrow the list to what the search matches', async () => {
    await search('19');

    expect(groupTitles()).toEqual(['Autobusy']);
    expect(lines()).toEqual(['199']);
  });

  it('should say so when the search matches nothing', async () => {
    await search('777');

    expect(lines()).toEqual([]);
    expect(element().querySelector('.note')?.textContent).toContain('pasuje');
  });

  it('should select a line and show it as selected', async () => {
    chip('8').click();
    await fixture.whenStable();

    expect(store.selected()).toEqual(['8']);
    expect(element().querySelector('.line--selected span')?.textContent?.trim()).toBe('8');
  });

  it('should show how many lines are selected and clear them all', async () => {
    chip('8').click();
    chip('122').click();
    await fixture.whenStable();
    const clear = element().querySelector('.clear') as HTMLButtonElement;

    expect(clear.textContent?.trim()).toBe('Wyczyść (2)');

    clear.click();
    await fixture.whenStable();

    expect(store.selected()).toEqual([]);
    expect(element().querySelector('.clear')).toBeNull();
    expect(element().querySelector('.line--selected')).toBeNull();
  });

  it('should offer nothing to clear while the map shows every line', async () => {
    expect(element().querySelector('.clear')).toBeNull();
  });
});
