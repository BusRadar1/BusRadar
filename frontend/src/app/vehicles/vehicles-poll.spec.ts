import { Observable, of, Subject, throwError } from 'rxjs';
import { Vehicle } from './vehicle';
import { VehiclesApi } from './vehicles-api';
import { pollVehicles, VEHICLES_POLL_INTERVAL_MS } from './vehicles-poll';

const VEHICLES: Vehicle[] = [
  {
    vehicleId: 145989,
    vehicleCode: '2810',
    line: '123',
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 35,
    readAt: '2026-11-08T17:16:32Z',
  },
];

// Only getVehicles is used, so the stub does not have to be a real VehiclesApi.
function apiStub(getVehicles: () => Observable<Vehicle[]>): VehiclesApi {
  return { getVehicles } as unknown as VehiclesApi;
}

describe('pollVehicles', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should request the vehicles at once and then on every interval', () => {
    const getVehicles = vi.fn(() => of(VEHICLES));
    const received: Vehicle[][] = [];
    const subscription = pollVehicles(apiStub(getVehicles)).subscribe((vehicles) =>
      received.push(vehicles),
    );

    expect(getVehicles).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS);
    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS);

    expect(getVehicles).toHaveBeenCalledTimes(3);
    expect(received).toEqual([VEHICLES, VEHICLES, VEHICLES]);
    subscription.unsubscribe();
  });

  it('should not start a second request while one is still in flight', () => {
    const inFlight = new Subject<Vehicle[]>();
    const getVehicles = vi.fn(() => inFlight.asObservable());
    const subscription = pollVehicles(apiStub(getVehicles)).subscribe();

    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS * 3);

    expect(getVehicles).toHaveBeenCalledTimes(1);

    inFlight.next(VEHICLES);
    inFlight.complete();
    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS);

    expect(getVehicles).toHaveBeenCalledTimes(2);
    subscription.unsubscribe();
  });

  it('should emit nothing for a failed request, so the markers on the map stay', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const getVehicles = vi
      .fn<() => Observable<Vehicle[]>>()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of(VEHICLES));
    const received: Vehicle[][] = [];
    const subscription = pollVehicles(apiStub(getVehicles)).subscribe((vehicles) =>
      received.push(vehicles),
    );

    expect(received).toEqual([]);

    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS);

    expect(received).toEqual([VEHICLES]);
    subscription.unsubscribe();
  });

  it('should log a failed request once per failure', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const getVehicles = vi.fn(() => throwError(() => new Error('offline')));
    const subscription = pollVehicles(apiStub(getVehicles)).subscribe();

    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS);

    expect(consoleError).toHaveBeenCalledTimes(2);
    subscription.unsubscribe();
  });

  it('should stop requesting once unsubscribed', () => {
    const getVehicles = vi.fn(() => of(VEHICLES));

    pollVehicles(apiStub(getVehicles)).subscribe().unsubscribe();
    vi.advanceTimersByTime(VEHICLES_POLL_INTERVAL_MS * 5);

    expect(getVehicles).toHaveBeenCalledTimes(1);
  });
});
