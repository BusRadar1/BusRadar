import * as L from 'leaflet';
import type { Vehicle } from '../vehicles/vehicle';

// The icon is a line number above a dot. These sizes are mirrored in vehicle-marker.css; change
// both together, because iconAnchor is calculated from them.
const DOT_SIZE = 12;
const LABEL_HEIGHT = 14;
const LABEL_GAP = 2;
const ICON_WIDTH = 44;

export const VEHICLE_ICON = {
  className: 'vehicle-marker',
  lineClass: 'vehicle-marker__line',
  dotClass: 'vehicle-marker__dot',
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

function createIcon(line: string): L.DivIcon {
  return L.divIcon({
    className: VEHICLE_ICON.className,
    iconSize: VEHICLE_ICON.size,
    iconAnchor: VEHICLE_ICON.anchor,
    html:
      `<span class="${VEHICLE_ICON.lineClass}">${escapeHtml(line)}</span>` +
      `<span class="${VEHICLE_ICON.dotClass}"></span>`,
  });
}

interface TrackedVehicle {
  readonly marker: L.Marker;
  line: string;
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

  addTo(map: L.Map): this {
    this.group.addTo(map);
    return this;
  }

  remove(): void {
    this.group.remove();
    this.group.clearLayers();
    this.tracked.clear();
  }

  /** Adds vehicles that are new, moves the ones already known, drops the ones that are gone. */
  update(vehicles: readonly Vehicle[]): void {
    const received = new Set<number>();

    for (const vehicle of vehicles) {
      received.add(vehicle.vehicleId);
      const tracked = this.tracked.get(vehicle.vehicleId);

      if (!tracked) {
        this.tracked.set(vehicle.vehicleId, this.add(vehicle));
        continue;
      }

      tracked.marker.setLatLng([vehicle.lat, vehicle.lon]);
      // A vehicle keeps its id across trips, so it can show up on a different line later.
      if (tracked.line !== vehicle.line) {
        this.relabel(tracked.marker, vehicle.line);
        tracked.line = vehicle.line;
      }
    }

    for (const [vehicleId, tracked] of this.tracked) {
      if (!received.has(vehicleId)) {
        this.group.removeLayer(tracked.marker);
        this.tracked.delete(vehicleId);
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

  private add(vehicle: Vehicle): TrackedVehicle {
    const marker = L.marker([vehicle.lat, vehicle.lon], {
      icon: createIcon(vehicle.line),
      // Nothing reacts to a click on a vehicle yet, and skipping mouse and keyboard handling keeps
      // several hundred markers cheap to add and move.
      interactive: false,
      keyboard: false,
    });
    this.group.addLayer(marker);
    return { marker, line: vehicle.line };
  }

  private relabel(marker: L.Marker, line: string): void {
    const label = marker.getElement()?.querySelector(`.${VEHICLE_ICON.lineClass}`);
    if (label) {
      // Writing the text keeps the element; setIcon would replace the whole node.
      label.textContent = line;
      return;
    }
    marker.setIcon(createIcon(line));
  }
}
