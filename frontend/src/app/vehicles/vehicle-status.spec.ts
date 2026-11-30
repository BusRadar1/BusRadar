import { vehicleStatus } from './vehicle-status';
import { DELAY_THRESHOLDS_S, POSITION_AGE_LIMITS_MS } from './vehicle-style.config';

const NOW = Date.parse('2026-11-30T12:00:00Z');

function readSecondsAgo(seconds: number): string {
  return new Date(NOW - seconds * 1000).toISOString();
}

function statusOf(delaySeconds: number, readAt = readSecondsAgo(10)) {
  return vehicleStatus({ delaySeconds, readAt }, NOW);
}

describe('vehicleStatus', () => {
  describe('delay colour', () => {
    it.each([
      [0, 'on-time'],
      [35, 'on-time'],
      [DELAY_THRESHOLDS_S.late, 'on-time'],
      [DELAY_THRESHOLDS_S.late + 1, 'late'],
      [DELAY_THRESHOLDS_S.veryLate, 'late'],
      [DELAY_THRESHOLDS_S.veryLate + 1, 'very-late'],
    ] as const)('should treat a delay of %i s as %s', (delay, expected) => {
      expect(statusOf(delay)).toBe(expected);
    });

    it('should place the limits at 3 and 6 minutes', () => {
      expect(DELAY_THRESHOLDS_S).toEqual({ late: 180, veryLate: 360 });
    });

    it('should treat an early vehicle as on time', () => {
      expect(statusOf(-1)).toBe('on-time');
      expect(statusOf(-900)).toBe('on-time');
    });

    it('should treat an outlier delay as very late', () => {
      expect(statusOf(3827)).toBe('very-late');
    });

    it('should not break on a delay that is not a number', () => {
      expect(statusOf(Number.NaN)).toBe('on-time');
    });
  });

  describe('position age', () => {
    const staleS = POSITION_AGE_LIMITS_MS.stale / 1000;
    const expiredS = POSITION_AGE_LIMITS_MS.expired / 1000;

    it('should place the limits at 2 and 5 minutes', () => {
      expect(POSITION_AGE_LIMITS_MS).toEqual({ stale: 120_000, expired: 300_000 });
    });

    it('should keep the delay colour up to the stale limit', () => {
      expect(statusOf(3827, readSecondsAgo(staleS))).toBe('very-late');
    });

    it('should mark a vehicle stale after the stale limit, whatever its delay', () => {
      expect(statusOf(0, readSecondsAgo(staleS + 1))).toBe('stale');
      expect(statusOf(3827, readSecondsAgo(expiredS))).toBe('stale');
    });

    it('should mark a vehicle expired after the expired limit', () => {
      expect(statusOf(0, readSecondsAgo(expiredS + 1))).toBe('expired');
    });

    it('should treat a position from the future as fresh', () => {
      expect(statusOf(0, readSecondsAgo(-30))).toBe('on-time');
    });

    it('should treat an unreadable readAt as stale', () => {
      expect(statusOf(0, 'not a date')).toBe('stale');
    });

    it('should read readAt with nanoseconds as sent by the tracking service', () => {
      expect(statusOf(400, '2026-11-30T11:59:50.123456789Z')).toBe('very-late');
    });
  });
});
