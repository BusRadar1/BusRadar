import type { Vehicle } from './vehicle';

export const VEHICLE_POPUP = {
  className: 'vehicle-popup',
  titleClass: 'vehicle-popup__title',
  rowClass: 'vehicle-popup__row',
} as const;

/** The delay rounded to whole minutes: `+4 min`, `-2 min`, or `on time` below half a minute. */
export function formatDelay(delaySeconds: number): string {
  if (!Number.isFinite(delaySeconds)) {
    return 'delay unknown';
  }
  const minutes = Math.round(delaySeconds / 60);
  if (minutes === 0) {
    return 'on time';
  }
  return minutes > 0 ? `+${minutes} min` : `${minutes} min`;
}

/** How long ago the position was read: `updated 12 s ago`, from a minute on `updated 3 min ago`. */
export function formatUpdatedAgo(readAt: string, now: number): string {
  const ageMs = now - Date.parse(readAt);
  if (Number.isNaN(ageMs)) {
    return 'update time unknown';
  }
  // A position from the future (clocks out of step) is shown as just read.
  const seconds = Math.max(0, Math.round(ageMs / 1000));
  if (seconds < 60) {
    return `updated ${seconds} s ago`;
  }
  return `updated ${Math.floor(seconds / 60)} min ago`;
}

function row(text: string): HTMLElement {
  const element = document.createElement('div');
  element.className = VEHICLE_POPUP.rowClass;
  element.textContent = text;
  return element;
}

/**
 * The content of the popup shown on a click: line and headsign, delay, vehicle code, and how old
 * the position is. Built from text nodes only, so nothing that comes from the API is read as markup.
 */
export function vehiclePopup(vehicle: Vehicle, now: number): HTMLElement {
  const popup = document.createElement('div');
  popup.className = VEHICLE_POPUP.className;

  const title = document.createElement('div');
  title.className = VEHICLE_POPUP.titleClass;
  title.textContent = `${vehicle.line} → ${vehicle.headsign}`;

  popup.append(
    title,
    row(`Delay: ${formatDelay(vehicle.delaySeconds)}`),
    row(`Vehicle: ${vehicle.vehicleCode}`),
    row(formatUpdatedAgo(vehicle.readAt, now)),
  );
  return popup;
}
