import { TestBed } from '@angular/core/testing';
import { SelectedVehicleStore } from './selected-vehicle-store';
import type { Vehicle } from './vehicle';

function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    vehicleId: 1,
    vehicleCode: '2810',
    line: '123',
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 60,
    readAt: '2026-11-30T12:00:00Z',
    ...overrides,
  };
}

describe('SelectedVehicleStore', () => {
  let store: SelectedVehicleStore;

  beforeEach(() => {
    store = TestBed.inject(SelectedVehicleStore);
  });

  function expectNothingSelected(): void {
    expect(store.vehicle()).toBeNull();
    expect(store.vehicleId()).toBeNull();
    expect(store.tracked()).toBe(false);
  }

  it('should start with nothing selected', () => {
    expectNothingSelected();
  });

  it('should hold the selected vehicle', () => {
    store.select(vehicle());

    expect(store.vehicle()).toEqual(vehicle());
    expect(store.vehicleId()).toBe(1);
    expect(store.tracked()).toBe(true);
  });

  it('should replace the selection when another vehicle is selected', () => {
    store.select(vehicle());

    store.select(vehicle({ vehicleId: 2 }));

    expect(store.vehicleId()).toBe(2);
  });

  it('should take the new data of the selected vehicle from a poll', () => {
    store.select(vehicle());

    store.refresh([vehicle({ vehicleId: 2 }), vehicle({ delaySeconds: 240, line: '8' })]);

    expect(store.vehicle()).toEqual(vehicle({ delaySeconds: 240, line: '8' }));
    expect(store.tracked()).toBe(true);
  });

  it('should keep the last data of a vehicle that is gone', () => {
    store.select(vehicle());
    store.refresh([vehicle({ delaySeconds: 240 })]);

    store.refresh([vehicle({ vehicleId: 2 })]);

    expect(store.vehicle()).toEqual(vehicle({ delaySeconds: 240 }));
    expect(store.tracked()).toBe(false);
  });

  it('should follow the vehicle again when it comes back', () => {
    store.select(vehicle());
    store.refresh([]);

    store.refresh([vehicle({ delaySeconds: 300 })]);

    expect(store.vehicle()?.delaySeconds).toBe(300);
    expect(store.tracked()).toBe(true);
  });

  it('should select nothing by itself when a poll arrives', () => {
    store.refresh([vehicle()]);

    expectNothingSelected();
  });

  it('should forget the vehicle when cleared', () => {
    store.select(vehicle());

    store.clear();
    store.refresh([vehicle()]);

    expectNothingSelected();
  });
});
