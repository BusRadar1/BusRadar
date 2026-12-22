import * as L from 'leaflet';
import type { Vehicle } from '../vehicles/vehicle';
import { MAP_ZOOM, TRICITY_CENTER } from './map-config';
import { LABEL_MIN_ZOOM } from '../vehicles/vehicle-style.config';
import { statusClass, VEHICLE_ICON, VehicleLayer } from './vehicle-layer';

function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    vehicleId: 145989,
    vehicleCode: '2810',
    line: '123',
    headsign: 'Brama Wyżynna',
    lat: 54.334,
    lon: 18.655,
    direction: 270,
    speed: 20,
    delaySeconds: 35,
    readAt: '2026-11-08T17:16:32Z',
    ...overrides,
  };
}

// Ten seconds after the readAt of the default vehicle, so its position counts as fresh.
const NOW = Date.parse('2026-11-08T17:16:42Z');

// Roughly the number of vehicles the ZTM API reports during the day.
const FLEET_SIZE = 400;

function fleet(): Vehicle[] {
  return Array.from({ length: FLEET_SIZE }, (_, index) =>
    vehicle({
      vehicleId: 1000 + index,
      line: String(100 + index),
      lat: 54.3 + index / 10_000,
      lon: 18.6 + index / 10_000,
    }),
  );
}

describe('VehicleLayer', () => {
  let container: HTMLElement;
  let map: L.Map;
  let layer: VehicleLayer;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    container = document.createElement('div');
    container.style.width = '800px';
    container.style.height = '600px';
    document.body.append(container);
    map = L.map(container).setView(TRICITY_CENTER, MAP_ZOOM.initial);
    layer = new VehicleLayer().addTo(map);
  });

  afterEach(() => {
    vi.useRealTimers();
    layer.remove();
    map.remove();
    container.remove();
  });

  function markerElements(): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>(`.${VEHICLE_ICON.className}`));
  }

  function elementOf(vehicleId: number): HTMLElement {
    const element = layer.markerFor(vehicleId)?.getElement();
    if (!element) {
      throw new Error(`Vehicle ${vehicleId} has no marker on the map`);
    }
    return element;
  }

  function labelOf(vehicleId: number): string | null | undefined {
    return elementOf(vehicleId).querySelector(`.${VEHICLE_ICON.lineClass}`)?.textContent;
  }

  function arrowOf(vehicleId: number): HTMLElement {
    const arrow = elementOf(vehicleId).querySelector<HTMLElement>(`.${VEHICLE_ICON.arrowClass}`);
    if (!arrow) {
      throw new Error(`Vehicle ${vehicleId} has no arrow element`);
    }
    return arrow;
  }

  function rotationOf(vehicleId: number): string {
    return arrowOf(vehicleId).style.getPropertyValue(VEHICLE_ICON.headingProperty).trim();
  }

  it('should add one marker per vehicle', () => {
    layer.update(fleet());

    expect(layer.size).toBe(FLEET_SIZE);
    expect(markerElements()).toHaveLength(FLEET_SIZE);
  });

  it('should move a vehicle it already knows instead of adding a second marker', () => {
    layer.update([vehicle({ vehicleId: 1, lat: 54.3, lon: 18.6 })]);

    layer.update([vehicle({ vehicleId: 1, lat: 54.4, lon: 18.7 })]);

    expect(layer.markerFor(1)?.getLatLng()).toEqual(L.latLng(54.4, 18.7));
    expect(layer.size).toBe(1);
    expect(markerElements()).toHaveLength(1);
  });

  it('should keep the element of an existing marker when it moves', () => {
    layer.update([vehicle({ vehicleId: 1, lat: 54.3, lon: 18.6 })]);
    const before = elementOf(1);

    layer.update([vehicle({ vehicleId: 1, lat: 54.4, lon: 18.7 })]);

    expect(elementOf(1)).toBe(before);
  });

  // The point of reusing markers: an update of the whole fleet must not replace 400 DOM nodes.
  it('should not rebuild any element when the whole fleet moves', () => {
    layer.update(fleet());
    const sampled = [1000, 1200, 1399];
    const before = sampled.map((vehicleId) => elementOf(vehicleId));

    layer.update(fleet().map((moved) => ({ ...moved, lat: moved.lat + 0.001 })));

    sampled.forEach((vehicleId, index) => {
      expect(elementOf(vehicleId)).toBe(before[index]);
    });
    expect(markerElements()).toHaveLength(FLEET_SIZE);
  });

  it('should remove a vehicle that is missing from the update', () => {
    layer.update([vehicle({ vehicleId: 1 }), vehicle({ vehicleId: 2 })]);

    layer.update([vehicle({ vehicleId: 1 })]);

    expect(layer.size).toBe(1);
    expect(layer.markerFor(2)).toBeUndefined();
    expect(markerElements()).toHaveLength(1);
  });

  it('should remove every marker when no vehicle is reported', () => {
    layer.update(fleet());

    layer.update([]);

    expect(layer.size).toBe(0);
    expect(markerElements()).toHaveLength(0);
  });

  it('should show the line number above the dot', () => {
    layer.update([vehicle({ vehicleId: 1, line: 'M32' })]);

    expect(labelOf(1)).toBe('M32');
    expect(Array.from(elementOf(1).children).map((child) => child.className)).toEqual([
      VEHICLE_ICON.lineClass,
      VEHICLE_ICON.dotClass,
    ]);
  });

  it('should put the centre of the dot on the coordinate', () => {
    layer.update([vehicle({ vehicleId: 1 })]);
    const icon = layer.markerFor(1)?.options.icon as L.DivIcon;
    const [width, height] = VEHICLE_ICON.size;
    const [anchorX, anchorY] = VEHICLE_ICON.anchor;

    expect(icon.options.iconAnchor).toEqual(VEHICLE_ICON.anchor);
    expect(anchorX).toBe(width / 2);
    // The dot sits at the bottom of the box, so its centre is half a dot above the bottom edge.
    expect(height - anchorY).toBe(VEHICLE_ICON.dotSize / 2);
  });

  it('should relabel a vehicle that changed line without replacing its element', () => {
    layer.update([vehicle({ vehicleId: 1, line: '123' })]);
    const before = elementOf(1);

    layer.update([vehicle({ vehicleId: 1, line: '8' })]);

    expect(labelOf(1)).toBe('8');
    expect(elementOf(1)).toBe(before);
  });

  it('should not let a line name inject markup', () => {
    const line = '<img src=x onerror=alert(1)>';

    layer.update([vehicle({ vehicleId: 1, line })]);

    expect(elementOf(1).querySelector('img')).toBeNull();
    expect(labelOf(1)).toBe(line);
  });

  describe('delay colour', () => {
    function delayedVehicle(delaySeconds: number): Vehicle {
      return vehicle({ vehicleId: 1, delaySeconds });
    }

    it.each([
      [-120, 'on-time'],
      [35, 'on-time'],
      [180, 'on-time'],
      [240, 'late'],
      [400, 'very-late'],
      [3827, 'very-late'],
    ] as const)('should colour a vehicle delayed by %i s as %s', (delay, status) => {
      layer.update([delayedVehicle(delay)], NOW);

      expect(elementOf(1).classList).toContain(statusClass(status));
    });

    it('should give a marker exactly one status class', () => {
      layer.update([delayedVehicle(400)], NOW);

      const statusClasses = Array.from(elementOf(1).classList).filter((name) =>
        name.startsWith(VEHICLE_ICON.statusClassPrefix),
      );
      expect(statusClasses).toEqual([statusClass('very-late')]);
    });

    it('should change the colour when the delay changes, keeping the element', () => {
      layer.update([delayedVehicle(60)], NOW);
      const before = elementOf(1);

      layer.update([delayedVehicle(400)], NOW);

      expect(elementOf(1)).toBe(before);
      expect(before.classList).toContain(statusClass('very-late'));
      expect(before.classList).not.toContain(statusClass('on-time'));
    });

    it('should keep the colour when the vehicle changes line', () => {
      layer.update([vehicle({ vehicleId: 1, line: '123', delaySeconds: 240 })], NOW);

      layer.update([vehicle({ vehicleId: 1, line: '8', delaySeconds: 240 })], NOW);

      expect(labelOf(1)).toBe('8');
      expect(elementOf(1).classList).toContain(statusClass('late'));
    });
  });

  describe('heading arrow', () => {
    it.each([0, 45, 270])('should rotate the arrow to a direction of %i degrees', (direction) => {
      layer.update([vehicle({ vehicleId: 1, direction })]);

      expect(arrowOf(1).hidden).toBe(false);
      expect(rotationOf(1)).toBe(`${direction}deg`);
    });

    it('should rotate only the arrow, not the line number or the dot', () => {
      layer.update([vehicle({ vehicleId: 1, direction: 90 })]);

      const rotated = elementOf(1).querySelectorAll('[style]');
      expect(Array.from(rotated)).toEqual([arrowOf(1)]);
    });

    it('should show no arrow when the vehicle is not moving', () => {
      layer.update([vehicle({ vehicleId: 1, speed: 0 })]);

      expect(arrowOf(1).hidden).toBe(true);
    });

    it('should show no arrow when the direction is missing', () => {
      layer.update([vehicle({ vehicleId: 1, direction: undefined })]);

      expect(arrowOf(1).hidden).toBe(true);
    });

    it('should keep the arrow of a stale vehicle', () => {
      const readAt = new Date(NOW - 3 * 60 * 1000).toISOString();

      layer.update([vehicle({ vehicleId: 1, direction: 90, readAt })]);

      expect(elementOf(1).classList).toContain(statusClass('stale'));
      expect(arrowOf(1).hidden).toBe(false);
      expect(rotationOf(1)).toBe('90deg');
    });

    it('should turn the existing arrow on the next update', () => {
      layer.update([vehicle({ vehicleId: 1, direction: 90 })]);
      const marker = elementOf(1);
      const arrow = arrowOf(1);

      layer.update([vehicle({ vehicleId: 1, direction: 135 })]);

      expect(rotationOf(1)).toBe('135deg');
      expect(elementOf(1)).toBe(marker);
      expect(arrowOf(1)).toBe(arrow);
    });

    it('should hide the arrow when the vehicle stops and show it when it moves again', () => {
      layer.update([vehicle({ vehicleId: 1, direction: 90, speed: 20 })]);
      const arrow = arrowOf(1);

      layer.update([vehicle({ vehicleId: 1, direction: 90, speed: 0 })]);
      expect(arrow.hidden).toBe(true);

      layer.update([vehicle({ vehicleId: 1, direction: 180, speed: 20 })]);
      expect(arrowOf(1)).toBe(arrow);
      expect(arrow.hidden).toBe(false);
      expect(rotationOf(1)).toBe('180deg');
    });

    it('should keep the arrow when the line and the delay change', () => {
      layer.update([vehicle({ vehicleId: 1, direction: 90, line: '123', delaySeconds: 0 })]);

      layer.update([vehicle({ vehicleId: 1, direction: 90, line: '8', delaySeconds: 400 })]);

      expect(labelOf(1)).toBe('8');
      expect(elementOf(1).classList).toContain(statusClass('very-late'));
      expect(rotationOf(1)).toBe('90deg');
    });
  });

  describe('position age', () => {
    const MINUTE = 60 * 1000;

    function readMinutesAgo(minutes: number): string {
      return new Date(NOW - minutes * MINUTE).toISOString();
    }

    it('should grey out a vehicle whose position is older than 2 minutes', () => {
      layer.update([vehicle({ vehicleId: 1, delaySeconds: 400, readAt: readMinutesAgo(3) })]);

      expect(elementOf(1).classList).toContain(statusClass('stale'));
      expect(elementOf(1).classList).not.toContain(statusClass('very-late'));
    });

    it('should not add a vehicle whose position is older than 5 minutes', () => {
      layer.update([
        vehicle({ vehicleId: 1, readAt: readMinutesAgo(6) }),
        vehicle({ vehicleId: 2, readAt: readMinutesAgo(1) }),
      ]);

      expect(layer.markerFor(1)).toBeUndefined();
      expect(layer.size).toBe(1);
      expect(markerElements()).toHaveLength(1);
    });

    it('should grey out and then remove a vehicle that stops reporting', () => {
      const silent = vehicle({ vehicleId: 1, readAt: readMinutesAgo(0) });
      layer.update([silent]);
      const element = elementOf(1);

      layer.update([silent], NOW + 3 * MINUTE);
      expect(elementOf(1)).toBe(element);
      expect(element.classList).toContain(statusClass('stale'));

      layer.update([silent], NOW + 6 * MINUTE);
      expect(layer.markerFor(1)).toBeUndefined();
      expect(markerElements()).toHaveLength(0);
    });

    it('should bring back the delay colour when a fresh position arrives', () => {
      layer.update([vehicle({ vehicleId: 1, delaySeconds: 240, readAt: readMinutesAgo(3) })]);

      layer.update([vehicle({ vehicleId: 1, delaySeconds: 240, readAt: readMinutesAgo(0) })]);

      expect(elementOf(1).classList).toContain(statusClass('late'));
      expect(elementOf(1).classList).not.toContain(statusClass('stale'));
    });
  });

  describe('line labels', () => {
    function labelsHidden(): boolean {
      return container.classList.contains(VEHICLE_ICON.labelsHiddenClass);
    }

    function zoomTo(zoom: number): void {
      map.setZoom(zoom, { animate: false });
    }

    it('should hide the labels at the initial zoom, below the limit', () => {
      expect(MAP_ZOOM.initial).toBeLessThan(LABEL_MIN_ZOOM);
      expect(labelsHidden()).toBe(true);
    });

    it('should show the labels from the limit in', () => {
      zoomTo(LABEL_MIN_ZOOM);
      expect(labelsHidden()).toBe(false);

      zoomTo(LABEL_MIN_ZOOM + 2);
      expect(labelsHidden()).toBe(false);
    });

    it('should hide the labels again when zooming back out', () => {
      zoomTo(LABEL_MIN_ZOOM);

      zoomTo(LABEL_MIN_ZOOM - 1);

      expect(labelsHidden()).toBe(true);
    });

    it('should keep the label text in the marker while it is hidden', () => {
      layer.update([vehicle({ vehicleId: 1, line: 'N9' })]);

      expect(labelsHidden()).toBe(true);
      expect(labelOf(1)).toBe('N9');
    });

    it('should leave the map container clean and stop listening when removed', () => {
      layer.remove();
      expect(labelsHidden()).toBe(false);

      zoomTo(LABEL_MIN_ZOOM - 1);
      expect(labelsHidden()).toBe(false);
    });
  });

  describe('selection', () => {
    let selected: Vehicle[];

    beforeEach(() => {
      selected = [];
      layer.remove();
      layer = new VehicleLayer((vehicle) => selected.push(vehicle)).addTo(map);
    });

    function clickDot(vehicleId: number): void {
      elementOf(vehicleId)
        .querySelector(`.${VEHICLE_ICON.dotClass}`)
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }

    function highlighted(): HTMLElement[] {
      return markerElements().filter((element) =>
        element.classList.contains(VEHICLE_ICON.selectedClass),
      );
    }

    it('should report the latest data of the clicked vehicle', () => {
      layer.update([vehicle({ vehicleId: 1 }), vehicle({ vehicleId: 2 })]);
      layer.update([vehicle({ vehicleId: 1, delaySeconds: 240 }), vehicle({ vehicleId: 2 })]);

      clickDot(1);

      expect(selected).toEqual([vehicle({ vehicleId: 1, delaySeconds: 240 })]);
    });

    it('should highlight only the selected vehicle', () => {
      layer.update([vehicle({ vehicleId: 1 }), vehicle({ vehicleId: 2 })]);

      layer.setSelected(1);
      expect(highlighted()).toEqual([elementOf(1)]);

      layer.setSelected(2);
      expect(highlighted()).toEqual([elementOf(2)]);

      layer.setSelected(null);
      expect(highlighted()).toEqual([]);
    });

    it('should keep the highlight when the vehicle changes its line, status and heading', () => {
      layer.update([vehicle({ vehicleId: 1 })]);
      layer.setSelected(1);

      layer.update([vehicle({ vehicleId: 1, line: '8', delaySeconds: 900, direction: 90 })]);

      expect(highlighted()).toEqual([elementOf(1)]);
    });

    it('should highlight the vehicle again when it comes back to the map', () => {
      layer.update([vehicle({ vehicleId: 1 })]);
      layer.setSelected(1);
      layer.update([]);

      layer.update([vehicle({ vehicleId: 1 })]);

      expect(highlighted()).toEqual([elementOf(1)]);
    });
  });
});
