import type { Vehicle } from './vehicle';
import { formatDelay, formatUpdatedAgo } from './vehicle-format';

export const VEHICLE_POPUP = {
  className: 'vehicle-popup',
  titleClass: 'vehicle-popup__title',
  rowClass: 'vehicle-popup__row',
} as const;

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
    row(`Opóźnienie: ${formatDelay(vehicle.delaySeconds)}`),
    row(`Pojazd: ${vehicle.vehicleCode}`),
    row(formatUpdatedAgo(vehicle.readAt, now)),
  );
  return popup;
}
