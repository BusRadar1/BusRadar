import type { Vehicle } from './vehicle';
import { formatDelay, formatUpdatedAgo, VEHICLE_POPUP, vehiclePopup } from './vehicle-popup';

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

describe('formatDelay', () => {
  it.each([
    [240, '+4 min'],
    [35, '+1 min'],
    [29, 'on time'],
    [0, 'on time'],
    [-29, 'on time'],
    [-120, '-2 min'],
    [3827, '+64 min'],
  ])('should show a delay of %i s as "%s"', (delay, expected) => {
    expect(formatDelay(delay)).toBe(expected);
  });

  it('should not break on a delay that is not a number', () => {
    expect(formatDelay(Number.NaN)).toBe('delay unknown');
  });
});

describe('formatUpdatedAgo', () => {
  it.each([
    [0, 'updated 0 s ago'],
    [12, 'updated 12 s ago'],
    [59, 'updated 59 s ago'],
    [60, 'updated 1 min ago'],
    [150, 'updated 2 min ago'],
  ])('should show a position read %i s ago as "%s"', (seconds, expected) => {
    expect(formatUpdatedAgo(readSecondsAgo(seconds), NOW)).toBe(expected);
  });

  it('should show a position from the future as just read', () => {
    expect(formatUpdatedAgo(readSecondsAgo(-30), NOW)).toBe('updated 0 s ago');
  });

  it('should not break on an unreadable readAt', () => {
    expect(formatUpdatedAgo('not a date', NOW)).toBe('update time unknown');
  });
});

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
    expect(rows(popup)).toEqual(['Delay: +4 min', 'Vehicle: 2810', 'updated 12 s ago']);
  });

  it('should show an early vehicle with a minus sign', () => {
    expect(rows(vehiclePopup(vehicle({ delaySeconds: -120 }), NOW))[0]).toBe('Delay: -2 min');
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
