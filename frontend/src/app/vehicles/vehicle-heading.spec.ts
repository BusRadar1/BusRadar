import { vehicleHeading } from './vehicle-heading';

describe('vehicleHeading', () => {
  it.each([0, 45, 180, 315])('should return a direction of %i degrees unchanged', (direction) => {
    expect(vehicleHeading({ direction, speed: 20 })).toBe(direction);
  });

  it('should treat 360 degrees as north', () => {
    expect(vehicleHeading({ direction: 360, speed: 20 })).toBe(0);
  });

  it('should have no heading when the vehicle is not moving', () => {
    expect(vehicleHeading({ direction: 90, speed: 0 })).toBeNull();
  });

  it.each([undefined, null, Number.NaN, -1])('should have no heading at a speed of %s', (speed) => {
    expect(vehicleHeading({ direction: 90, speed: speed as number })).toBeNull();
  });

  it.each([undefined, null, Number.NaN, Number.POSITIVE_INFINITY, -45, 361])(
    'should have no heading for a direction of %s',
    (direction) => {
      expect(vehicleHeading({ direction: direction as number, speed: 20 })).toBeNull();
    },
  );
});
