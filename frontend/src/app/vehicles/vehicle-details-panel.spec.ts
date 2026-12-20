import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectedVehicleStore } from './selected-vehicle-store';
import type { Vehicle } from './vehicle';
import { VEHICLE_DETAILS_TEXT, VehicleDetailsPanel } from './vehicle-details-panel';

const NOW = Date.parse('2026-11-30T12:00:00Z');

function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    vehicleId: 1,
    vehicleCode: '2810',
    line: '8',
    headsign: 'Jelitkowo',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 32,
    delaySeconds: 240,
    readAt: new Date(NOW - 12_000).toISOString(),
    ...overrides,
  };
}

describe('VehicleDetailsPanel', () => {
  let fixture: ComponentFixture<VehicleDetailsPanel>;
  let element: HTMLElement;
  let store: SelectedVehicleStore;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    store = TestBed.inject(SelectedVehicleStore);
    store.select(vehicle());
    fixture = TestBed.createComponent(VehicleDetailsPanel);
    element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  function textOf(selector: string): string | undefined {
    return element.querySelector(selector)?.textContent?.trim();
  }

  function rows(): (string | undefined)[][] {
    return Array.from(element.querySelectorAll('.row')).map((row) =>
      Array.from(row.children).map((cell) => cell.textContent?.trim()),
    );
  }

  it('should show the route, delay, speed, code and age of the position', () => {
    expect(textOf('.route')).toBe('8 → Jelitkowo');
    expect(rows()).toEqual([
      [VEHICLE_DETAILS_TEXT.delay, '+4 min'],
      [VEHICLE_DETAILS_TEXT.speed, '32 km/h'],
      [VEHICLE_DETAILS_TEXT.code, '2810'],
    ]);
    expect(textOf('.updated')).toBe('zaktualizowano 12 s temu');
    expect(element.querySelector('.gone')).toBeNull();
  });

  it('should show the new data after a poll', () => {
    store.refresh([vehicle({ line: '6', headsign: 'Łostowice', delaySeconds: 0, speed: 0 })]);
    fixture.detectChanges();

    expect(textOf('.route')).toBe('6 → Łostowice');
    expect(rows().map(([, value]) => value)).toEqual(['punktualnie', '0 km/h', '2810']);
  });

  it('should keep counting the age between polls', () => {
    vi.advanceTimersByTime(3000);
    fixture.detectChanges();

    expect(textOf('.updated')).toBe('zaktualizowano 15 s temu');
  });

  it('should say that the vehicle is no longer tracked and keep its last data', () => {
    store.refresh([]);
    fixture.detectChanges();

    expect(textOf('.gone')).toBe(VEHICLE_DETAILS_TEXT.gone);
    expect(textOf('.route')).toBe('8 → Jelitkowo');
  });

  it('should drop the message when the vehicle comes back', () => {
    store.refresh([]);
    fixture.detectChanges();

    store.refresh([vehicle()]);
    fixture.detectChanges();

    expect(element.querySelector('.gone')).toBeNull();
  });

  it('should not let a value from the api inject markup', () => {
    const headsign = '<img src=x onerror=alert(1)>';

    store.select(vehicle({ headsign }));
    fixture.detectChanges();

    expect(element.querySelector('img')).toBeNull();
    expect(textOf('.route')).toBe(`8 → ${headsign}`);
  });
});
