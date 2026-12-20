import type { Vehicle } from './vehicle';
import { VEHICLE_POPUP, vehiclePopup } from './vehicle-popup';

const NOW = Date.parse('2026-11-30T12:00:00Z');

function readSecondsAgo(seconds: number): string {
  return new Date(NOW - seconds * 1000).toISOString();
}

function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    vehicleId: 145989,
    vehicleCode: '2810',
    line: '123',
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 240,
    readAt: readSecondsAgo(12),
    ...overrides,
  };
}

describe('vehiclePopup', () => {
  function rows(popup: HTMLElement): (string | null)[] {
    return Array.from(popup.querySelectorAll(`.${VEHICLE_POPUP.rowClass}`)).map(
      (row) => row.textContent,
    );
  }

  it('should show the line, headsign, delay, vehicle code and age of the position', () => {
    const popup = vehiclePopup(vehicle(), NOW);

    expect(popup.querySelector(`.${VEHICLE_POPUP.titleClass}`)?.textContent).toBe(
      '123 → Brama Wyżynna',
    );
    expect(rows(popup)).toEqual(['Opóźnienie: +4 min', 'Pojazd: 2810', 'zaktualizowano 12 s temu']);
  });

  it('should show an early vehicle with a minus sign', () => {
    expect(rows(vehiclePopup(vehicle({ delaySeconds: -120 }), NOW))[0]).toBe('Opóźnienie: -2 min');
  });

  it('should not let a value from the api inject markup', () => {
    const headsign = '<img src=x onerror=alert(1)>';

    const popup = vehiclePopup(vehicle({ headsign }), NOW);

    expect(popup.querySelector('img')).toBeNull();
    expect(popup.querySelector(`.${VEHICLE_POPUP.titleClass}`)?.textContent).toBe(
      `123 → ${headsign}`,
    );
  });
});
