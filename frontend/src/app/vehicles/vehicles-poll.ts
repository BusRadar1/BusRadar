import { catchError, EMPTY, exhaustMap, interval, Observable, startWith } from 'rxjs';
import { Vehicle } from './vehicle';
import { VehiclesApi } from './vehicles-api';

export const VEHICLES_POLL_INTERVAL_MS = 10_000;

/**
 * Emits the vehicles every `intervalMs`, starting at once.
 *
 * Two properties the live map depends on:
 *  - requests never overlap. `exhaustMap` ignores a tick while a request is still in flight, so a
 *    slow tracking-service cannot pile up requests.
 *  - a failed request does not end the stream. It is swallowed, which leaves the markers already
 *    on the map untouched, and the next tick tries again.
 */
export function pollVehicles(
  api: VehiclesApi,
  intervalMs: number = VEHICLES_POLL_INTERVAL_MS,
): Observable<Vehicle[]> {
  return interval(intervalMs).pipe(
    startWith(0),
    exhaustMap(() =>
      api.getVehicles().pipe(
        catchError((error: unknown) => {
          console.error('Fetching the vehicles failed, keeping the markers on the map.', error);
          return EMPTY;
        }),
      ),
    ),
  );
}
