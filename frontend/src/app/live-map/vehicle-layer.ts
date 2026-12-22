import * as L from 'leaflet';
import type { Vehicle } from '../vehicles/vehicle';
import { vehicleHeading } from '../vehicles/vehicle-heading';
import { type VehicleStatus, vehicleStatus } from '../vehicles/vehicle-status';
import { LABEL_MIN_ZOOM } from '../vehicles/vehicle-style.config';

// The icon is a line number above a dot. These sizes are mirrored in vehicle-marker.css; change
// both together, because iconAnchor is calculated from them.
const DOT_SIZE = 12;
const LABEL_HEIGHT = 14;
// Leaves room for the heading arrow, so that it does not touch the line number when it points north.
const LABEL_GAP = 8;
const ICON_WIDTH = 44;
// Lifts the selected vehicle above its neighbours, which Leaflet stacks by latitude.
const SELECTED_Z_OFFSET = 1000;

export const VEHICLE_ICON = {
  className: 'vehicle-marker',
  lineClass: 'vehicle-marker__line',
  dotClass: 'vehicle-marker__dot',
  arrowClass: 'vehicle-marker__arrow',
  // The rotation of the arrow, read by vehicle-marker.css.
  headingProperty: '--vehicle-heading',
  statusClassPrefix: 'vehicle-marker--',
  selectedClass: 'vehicle-marker--selected',
  labelsHiddenClass: 'vehicle-labels-hidden',
  dotSize: DOT_SIZE,
  size: [ICON_WIDTH, LABEL_HEIGHT + LABEL_GAP + DOT_SIZE] as L.PointTuple,
  // The anchor points at the centre of the dot, not at the centre of the box. Anchoring the box
  // would draw every vehicle half a label north of where it actually is.
  anchor: [ICON_WIDTH / 2, LABEL_HEIGHT + LABEL_GAP + DOT_SIZE / 2] as L.PointTuple,
} as const;

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// The line name comes from the API, so it never reaches the icon's markup unescaped.
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function statusClass(status: VehicleStatus): string {
  return `${VEHICLE_ICON.statusClassPrefix}${status}`;
}

// The arrow is always in the markup and only hidden when there is no heading, so that a vehicle that
// starts or stops does not need new elements.
function arrowHtml(heading: number | null): string {
  const state =
    heading === null ? 'hidden' : `style="${VEHICLE_ICON.headingProperty}: ${heading}deg"`;
  return `<span class="${VEHICLE_ICON.arrowClass}" ${state}></span>`;
}

function createIcon(line: string, status: VehicleStatus, heading: number | null): L.DivIcon {
  return L.divIcon({
    className: `${VEHICLE_ICON.className} ${statusClass(status)}`,
    iconSize: VEHICLE_ICON.size,
    iconAnchor: VEHICLE_ICON.anchor,
    html:
      `<span class="${VEHICLE_ICON.lineClass}">${escapeHtml(line)}</span>` +
      `<span class="${VEHICLE_ICON.dotClass}">${arrowHtml(heading)}</span>`,
  });
}

interface TrackedVehicle {
  readonly marker: L.Marker;
  line: string;
  status: VehicleStatus;
  heading: number | null;
  vehicle: Vehicle;
}

/**
 * Holds one Leaflet marker per vehicle and keeps it in step with the latest response.
 *
 * Markers are never thrown away and rebuilt on an update: a known vehicle is moved with
 * `setLatLng`, which reuses the element already in the DOM. With about 400 vehicles arriving every
 * 10 s, recreating them instead would mean replacing 400 nodes on every poll.
 */
export class VehicleLayer {
  private readonly group = L.layerGroup();
  private readonly tracked = new Map<number, TrackedVehicle>();
  private map?: L.Map;
  private selectedId: number | null = null;

  /** `onSelect` gets the latest data of a vehicle when its dot is clicked. */
  constructor(private readonly onSelect: (vehicle: Vehicle) => void = () => undefined) {}

  addTo(map: L.Map): this {
    this.map = map;
    this.group.addTo(map);
    map.on('zoomend', this.toggleLabels);
    this.toggleLabels();
    return this;
  }

  remove(): void {
    if (this.map) {
      this.map.off('zoomend', this.toggleLabels);
      this.map.getContainer().classList.remove(VEHICLE_ICON.labelsHiddenClass);
      this.map = undefined;
    }
    this.group.remove();
    this.group.clearLayers();
    this.tracked.clear();
  }

  private readonly toggleLabels = (): void => {
    if (this.map) {
      const hidden = this.map.getZoom() < LABEL_MIN_ZOOM;
      this.map.getContainer().classList.toggle(VEHICLE_ICON.labelsHiddenClass, hidden);
    }
  };

  update(vehicles: readonly Vehicle[], now: number = Date.now()): void {
    const received = new Set<number>();

    for (const vehicle of vehicles) {
      const status = vehicleStatus(vehicle, now);
      // The tracking service keeps the last position of every vehicle, even one that stopped
      if (status === 'expired') {
        continue;
      }
      received.add(vehicle.vehicleId);
      const tracked = this.tracked.get(vehicle.vehicleId);

      if (!tracked) {
        this.tracked.set(vehicle.vehicleId, this.add(vehicle, status));
        continue;
      }

      tracked.vehicle = vehicle;
      tracked.marker.setLatLng([vehicle.lat, vehicle.lon]);
      // A vehicle keeps its id across trips, so it can show up on a different line later.
      if (tracked.line !== vehicle.line) {
        this.relabel(tracked, vehicle.line);
      }
      if (tracked.status !== status) {
        this.restyle(tracked, status);
      }
      const heading = vehicleHeading(vehicle);
      if (tracked.heading !== heading) {
        this.turn(tracked, heading);
      }
    }

    for (const [vehicleId, tracked] of this.tracked) {
      if (!received.has(vehicleId)) {
        this.group.removeLayer(tracked.marker);
        this.tracked.delete(vehicleId);
      }
    }
  }

  /**
   * Highlights one vehicle, or none for `null`. The choice outlives the marker: a vehicle that
   * leaves the map and comes back, for example through the line filter, is highlighted again.
   */
  setSelected(vehicleId: number | null): void {
    const previous = this.selectedId;
    this.selectedId = vehicleId;
    for (const id of [previous, vehicleId]) {
      const tracked = id === null ? undefined : this.tracked.get(id);
      if (tracked) {
        this.highlight(tracked);
      }
    }
  }

  /** The marker of a vehicle, for tests and for features that need to reach one marker. */
  markerFor(vehicleId: number): L.Marker | undefined {
    return this.tracked.get(vehicleId)?.marker;
  }

  /** How many vehicles are on the map. */
  get size(): number {
    return this.tracked.size;
  }

  private add(vehicle: Vehicle, status: VehicleStatus): TrackedVehicle {
    const heading = vehicleHeading(vehicle);
    const marker = L.marker([vehicle.lat, vehicle.lon], {
      icon: createIcon(vehicle.line, status, heading),
      // A click selects the vehicle. Keyboard focus stays off: 400 extra tab stops would make the rest
      // of the page unreachable by keyboard.
      interactive: true,
      keyboard: false,
    });
    const tracked: TrackedVehicle = { marker, line: vehicle.line, status, heading, vehicle };
    marker.on('click', () => this.onSelect(tracked.vehicle));
    this.group.addLayer(marker);
    this.highlight(tracked);
    return tracked;
  }

  private highlight(tracked: TrackedVehicle): void {
    const selected = tracked.vehicle.vehicleId === this.selectedId;
    tracked.marker.getElement()?.classList.toggle(VEHICLE_ICON.selectedClass, selected);
    tracked.marker.setZIndexOffset(selected ? SELECTED_Z_OFFSET : 0);
  }

  private relabel(tracked: TrackedVehicle, line: string): void {
    tracked.line = line;
    const label = tracked.marker.getElement()?.querySelector(`.${VEHICLE_ICON.lineClass}`);
    if (label) {
      // Writing the text keeps the element; setIcon would replace the whole node.
      label.textContent = line;
      return;
    }
    tracked.marker.setIcon(createIcon(line, tracked.status, tracked.heading));
  }

  private restyle(tracked: TrackedVehicle, status: VehicleStatus): void {
    const element = tracked.marker.getElement();
    if (element) {
      // Swapping the class keeps the element, for the same reason as in relabel.
      element.classList.replace(statusClass(tracked.status), statusClass(status));
    } else {
      tracked.marker.setIcon(createIcon(tracked.line, status, tracked.heading));
    }
    tracked.status = status;
  }

  private turn(tracked: TrackedVehicle, heading: number | null): void {
    tracked.heading = heading;
    const arrow = tracked.marker
      .getElement()
      ?.querySelector<HTMLElement>(`.${VEHICLE_ICON.arrowClass}`);
    if (!arrow) {
      tracked.marker.setIcon(createIcon(tracked.line, tracked.status, heading));
      return;
    }
    // Turning or hiding the arrow keeps the element, for the same reason as in relabel.
    arrow.hidden = heading === null;
    if (heading !== null) {
      arrow.style.setProperty(VEHICLE_ICON.headingProperty, `${heading}deg`);
    }
  }
}
