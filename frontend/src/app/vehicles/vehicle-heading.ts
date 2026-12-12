import type { Vehicle } from './vehicle';

/**
 * Where a vehicle is going, in degrees clockwise from north, or `null` when no arrow should be
 * shown: the vehicle is not moving, or its direction is missing or outside 0-360.
 */
export function vehicleHeading(vehicle: Pick<Vehicle, 'direction' | 'speed'>): number | null {
  const { direction, speed } = vehicle;

  // Written as "not above zero" so that a missing or unreadable speed also counts as standing.
  if (!(speed > 0)) {
    return null;
  }
  // The API response is not validated, so a missing direction can get here despite the type.
  if (!Number.isFinite(direction) || direction < 0 || direction > 360) {
    return null;
  }
  return direction % 360;
}
