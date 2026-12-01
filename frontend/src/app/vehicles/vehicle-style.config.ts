// Every threshold that decides how a vehicle looks on the map lives here and nowhere else.

/** Delay limits in seconds. */
export const DELAY_THRESHOLDS_S = {
  late: 3 * 60,
  veryLate: 6 * 60,
} as const;

export const POSITION_AGE_LIMITS_MS = {
  stale: 2 * 60 * 1000,
  expired: 5 * 60 * 1000,
} as const;

/**
 * Line numbers are shown from this zoom level in.
 */
export const LABEL_MIN_ZOOM = 14;
