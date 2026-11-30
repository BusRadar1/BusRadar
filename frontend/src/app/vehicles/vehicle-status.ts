import type { Vehicle } from './vehicle';
import { DELAY_THRESHOLDS_S, POSITION_AGE_LIMITS_MS } from './vehicle-style.config';

/**
 * How a vehicle is shown on the map.
 *  - `on-time`, `late`, `very-late`: a fresh position, coloured by delay.
 *  - `stale`: the position is too old to trust, the delay no longer matters.
 *  - `expired`: the position is so old that the vehicle should not be on the map at all.
 */
export type VehicleStatus = 'on-time' | 'late' | 'very-late' | 'stale' | 'expired';

/** The status of a vehicle  */
export function vehicleStatus(
  vehicle: Pick<Vehicle, 'delaySeconds' | 'readAt'>,
  now: number,
): VehicleStatus {
  const age = now - Date.parse(vehicle.readAt);

  if (Number.isNaN(age)) {
    return 'stale';
  }
  if (age > POSITION_AGE_LIMITS_MS.expired) {
    return 'expired';
  }
  if (age > POSITION_AGE_LIMITS_MS.stale) {
    return 'stale';
  }
  return delayStatus(vehicle.delaySeconds);
}

function delayStatus(delaySeconds: number): VehicleStatus {
  if (delaySeconds > DELAY_THRESHOLDS_S.veryLate) {
    return 'very-late';
  }
  if (delaySeconds > DELAY_THRESHOLDS_S.late) {
    return 'late';
  }
  return 'on-time';
}
