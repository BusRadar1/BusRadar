import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import * as L from 'leaflet';
import { EMPTY, Observable, Subject } from 'rxjs';
import { PanelService } from '../panel/panel-service';
import { LINE_FILTER_TEXT } from '../vehicles/line-filter-panel';
import { LineFilterStore } from '../vehicles/line-filter-store';
import { SelectedVehicleStore } from '../vehicles/selected-vehicle-store';
import type { Vehicle } from '../vehicles/vehicle';
import { VehicleDetailsPanel } from '../vehicles/vehicle-details-panel';
import { VehiclesApi } from '../vehicles/vehicles-api';
import { CLEAN_LAYER_FACTORY, type CleanLayerFactory } from './base-layers';
import { LINE_FILTER_CONTROL } from './line-filter-control';
import { LiveMap } from './live-map';
import { BASE_MAPS, MAP_ZOOM, TRICITY_BOUNDS } from './map-config';
import { VEHICLE_ICON } from './vehicle-layer';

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
    // Fresh, so the vehicle is shown. How age changes a marker is covered in vehicle-layer.spec.ts.
    readAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('LiveMap', () => {
  // The data source is stubbed in every test: no test reaches the tracking api.
  async function createMap(factory: CleanLayerFactory, vehicles: Observable<Vehicle[]> = EMPTY) {
    TestBed.configureTestingModule({
      imports: [LiveMap],
      providers: [
        // The line filter lives in the URL, so the map needs a router even when nothing navigates.
        provideRouter([{ path: '**', children: [] }]),
        { provide: CLEAN_LAYER_FACTORY, useValue: factory },
        { provide: VehiclesApi, useValue: { getVehicles: () => vehicles } },
      ],
    });
    const fixture = TestBed.createComponent(LiveMap);
    await fixture.whenStable();
    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      map: fixture.componentInstance['map'] as L.Map,
    };
  }

  function tileLayers(map: L.Map): L.TileLayer[] {
    const layers: L.TileLayer[] = [];
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) {
        layers.push(layer);
      }
    });
    return layers;
  }

  describe('with the clean map available', () => {
    const clean = L.layerGroup();
    let element: HTMLElement;
    let map: L.Map;

    beforeEach(async () => {
      ({ element, map } = await createMap(() => Promise.resolve(clean)));
    });

    it('should render a map without markers', () => {
      expect(element.querySelector('.leaflet-container')).toBeTruthy();
      expect(element.querySelector('.leaflet-marker-icon')).toBeNull();
    });

    it('should show the clean map and not the standard OpenStreetMap map', () => {
      expect(map.hasLayer(clean)).toBe(true);
      expect(tileLayers(map)).toHaveLength(0);
    });

    it('should offer both maps in the layer control, with the clean map selected', () => {
      const labels = Array.from(element.querySelectorAll('.leaflet-control-layers-base label')).map(
        (label) => label.textContent?.trim(),
      );
      const checked = element.querySelector<HTMLInputElement>(
        '.leaflet-control-layers-base input:checked',
      );

      expect(labels).toEqual([BASE_MAPS.clean.label, BASE_MAPS.osm.label]);
      expect(checked?.closest('label')?.textContent?.trim()).toBe(BASE_MAPS.clean.label);
    });

    it('should switch to the standard OpenStreetMap map from the layer control', () => {
      const osmInput = Array.from(
        element.querySelectorAll<HTMLInputElement>('.leaflet-control-layers-base input'),
      ).find((input) => input.closest('label')?.textContent?.trim() === BASE_MAPS.osm.label);

      osmInput?.click();

      expect(map.hasLayer(clean)).toBe(false);
      expect(tileLayers(map).map((layer) => layer.getTileUrl({ x: 1, y: 2 } as L.Coords))).toEqual([
        `https://tile.openstreetmap.org/${MAP_ZOOM.initial}/1/2.png`,
      ]);
    });

    it('should not pan outside the bounds', () => {
      map.setView([52.2297, 21.0122], MAP_ZOOM.initial, { animate: false });

      expect(L.latLngBounds(TRICITY_BOUNDS).pad(0.001).contains(map.getCenter())).toBe(true);
    });

    it('should limit the zoom range', () => {
      map.setZoom(3, { animate: false });
      expect(map.getZoom()).toBe(MAP_ZOOM.min);

      map.setZoom(19, { animate: false });
      expect(map.getZoom()).toBe(MAP_ZOOM.max);
    });
  });

  describe('with the clean map unavailable', () => {
    it('should fall back to the standard OpenStreetMap map', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      const { element, map } = await createMap(() => Promise.reject(new Error('no WebGL')));

      expect(tileLayers(map)).toHaveLength(1);
      expect(element.querySelector('.leaflet-control-layers')).toBeNull();
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });
  });

  describe('when destroyed before the clean map has loaded', () => {
    it('should not add any layer to the removed map', async () => {
      let resolveLayer: (layer: L.Layer) => void = () => undefined;
      const pending = new Promise<L.Layer>((resolve) => (resolveLayer = resolve));
      const clean = L.layerGroup();

      TestBed.configureTestingModule({
        imports: [LiveMap],
        providers: [
          provideRouter([{ path: '**', children: [] }]),
          { provide: CLEAN_LAYER_FACTORY, useValue: () => pending },
          { provide: VehiclesApi, useValue: { getVehicles: () => EMPTY } },
        ],
      });
      const fixture = TestBed.createComponent(LiveMap);
      fixture.detectChanges();
      const map = fixture.componentInstance['map'] as L.Map;

      fixture.destroy();
      resolveLayer(clean);
      await pending;
      await Promise.resolve();

      expect(map.hasLayer(clean)).toBe(false);
    });
  });

  describe('with vehicles from the tracking api', () => {
    const clean = L.layerGroup();
    let vehicles: Subject<Vehicle[]>;
    let fixture: ComponentFixture<LiveMap>;
    let element: HTMLElement;
    let map: L.Map;

    beforeEach(async () => {
      vehicles = new Subject<Vehicle[]>();
      ({ fixture, element, map } = await createMap(
        () => Promise.resolve(clean),
        vehicles.asObservable(),
      ));
    });

    function markers(): HTMLElement[] {
      return Array.from(element.querySelectorAll<HTMLElement>(`.${VEHICLE_ICON.className}`));
    }

    function lines(): (string | null | undefined)[] {
      return markers().map(
        (marker) => marker.querySelector(`.${VEHICLE_ICON.lineClass}`)?.textContent,
      );
    }

    it('should show a dot with the line number for every vehicle', () => {
      vehicles.next([vehicle({ vehicleId: 1 }), vehicle({ vehicleId: 2, line: '8' })]);

      expect(markers()).toHaveLength(2);
      expect(lines()).toEqual(['123', '8']);
    });

    it('should move a marker when the next response arrives', () => {
      vehicles.next([vehicle({ vehicleId: 1, lat: 54.3, lon: 18.6 })]);
      const before = markers()[0];

      vehicles.next([vehicle({ vehicleId: 1, lat: 54.4, lon: 18.7 })]);

      expect(markers()).toHaveLength(1);
      expect(markers()[0]).toBe(before);
    });

    it('should remove a marker for a vehicle that is no longer reported', () => {
      vehicles.next([vehicle({ vehicleId: 1 }), vehicle({ vehicleId: 2 })]);

      vehicles.next([vehicle({ vehicleId: 2 })]);

      expect(markers()).toHaveLength(1);
    });

    it('should keep the markers already on the map when a request fails', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vehicles.next([vehicle({ vehicleId: 1 })]);

      vehicles.error(new Error('the tracking service is offline'));

      expect(markers()).toHaveLength(1);
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('should keep the vehicles when the base map is switched', () => {
      vehicles.next([vehicle({ vehicleId: 1 })]);
      const osmInput = Array.from(
        element.querySelectorAll<HTMLInputElement>('.leaflet-control-layers-base input'),
      ).find((input) => input.closest('label')?.textContent?.trim() === BASE_MAPS.osm.label);

      osmInput?.click();

      expect(map.hasLayer(clean)).toBe(false);
      expect(markers()).toHaveLength(1);
    });

    it('should stop polling when the component is destroyed', () => {
      expect(vehicles.observed).toBe(true);

      fixture.destroy();

      expect(vehicles.observed).toBe(false);
    });
  });
  describe('with the line filter', () => {
    const clean = L.layerGroup();
    const fleet = [
      vehicle({ vehicleId: 1, line: '123' }),
      vehicle({ vehicleId: 2, line: '8' }),
      vehicle({ vehicleId: 3, line: '8' }),
    ];
    let vehicles: Subject<Vehicle[]>;
    let fixture: ComponentFixture<LiveMap>;
    let element: HTMLElement;
    let store: LineFilterStore;
    let panel: PanelService;

    beforeEach(async () => {
      vehicles = new Subject<Vehicle[]>();
      ({ fixture, element } = await createMap(
        () => Promise.resolve(clean),
        vehicles.asObservable(),
      ));
      await TestBed.inject(Router).navigateByUrl('/');
      store = TestBed.inject(LineFilterStore);
      panel = TestBed.inject(PanelService);
    });

    function shownLines(): string[] {
      return Array.from(element.querySelectorAll(`.${VEHICLE_ICON.lineClass}`))
        .map((line) => line.textContent ?? '')
        .sort();
    }

    function button(): HTMLButtonElement {
      return element.querySelector<HTMLButtonElement>(`.${LINE_FILTER_CONTROL.buttonClass}`)!;
    }

    function badge(): HTMLElement {
      return element.querySelector<HTMLElement>(`.${LINE_FILTER_CONTROL.countClass}`)!;
    }

    it('should offer the lines of the latest response, trams and buses apart', () => {
      vehicles.next(fleet);

      expect(store.groups()).toEqual({ trams: ['8'], buses: ['123'] });
    });

    it('should not offer a line whose vehicles are too old to be on the map', () => {
      // POSITION_AGE_LIMITS_MS.expired is 5 minutes; the tracking service keeps reporting the last
      // position of a vehicle that has finished for the day.
      const parked = vehicle({
        vehicleId: 4,
        line: '255',
        readAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      });

      vehicles.next([...fleet, parked]);

      expect(store.groups()).toEqual({ trams: ['8'], buses: ['123'] });
      expect(shownLines()).toEqual(['123', '8', '8']);
    });

    it('should open the line filter in the panel', () => {
      button().click();

      expect(panel.content()?.title).toBe(LINE_FILTER_TEXT.title);
    });

    it('should take the markers of the other lines off the map, without waiting for a response', async () => {
      vehicles.next(fleet);

      store.toggle('8');
      await fixture.whenStable();

      expect(shownLines()).toEqual(['8', '8']);
    });

    it('should bring the markers back when the filter is cleared', async () => {
      vehicles.next(fleet);
      store.toggle('8');
      await fixture.whenStable();

      store.clear();
      await fixture.whenStable();

      expect(shownLines()).toEqual(['123', '8', '8']);
    });

    it('should show on the button how many lines are selected', async () => {
      expect(badge().hidden).toBe(true);

      store.toggle('8');
      store.toggle('123');
      await fixture.whenStable();

      expect(badge().hidden).toBe(false);
      expect(badge().textContent).toBe('2');
      expect(button().getAttribute('aria-label')).toContain('2');
    });

    it('should open already filtered when the URL names lines', async () => {
      await TestBed.inject(Router).navigateByUrl('/?lines=8');

      vehicles.next(fleet);
      // The markers are filtered as the response arrives; the badge follows on the next render.
      await fixture.whenStable();

      expect(shownLines()).toEqual(['8', '8']);
      expect(badge().textContent).toBe('1');
    });
  });

  describe('with the vehicle details', () => {
    const tram = vehicle({ vehicleId: 1, line: '8' });
    const bus = vehicle({ vehicleId: 2, line: '123' });
    let vehicles: Subject<Vehicle[]>;
    let fixture: ComponentFixture<LiveMap>;
    let element: HTMLElement;
    let panel: PanelService;
    let store: SelectedVehicleStore;

    beforeEach(async () => {
      vehicles = new Subject<Vehicle[]>();
      ({ fixture, element } = await createMap(
        () => Promise.resolve(L.layerGroup()),
        vehicles.asObservable(),
      ));
      panel = TestBed.inject(PanelService);
      store = TestBed.inject(SelectedVehicleStore);
      vehicles.next([tram, bus]);
    });

    async function clickLine(line: string): Promise<void> {
      const marker = Array.from(
        element.querySelectorAll<HTMLElement>(`.${VEHICLE_ICON.className}`),
      ).find((item) => item.querySelector(`.${VEHICLE_ICON.lineClass}`)?.textContent === line);
      marker
        ?.querySelector(`.${VEHICLE_ICON.dotClass}`)
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await fixture.whenStable();
    }

    function highlightedLines(): (string | null | undefined)[] {
      return Array.from(element.querySelectorAll(`.${VEHICLE_ICON.selectedClass}`)).map(
        (marker) => marker.querySelector(`.${VEHICLE_ICON.lineClass}`)?.textContent,
      );
    }

    it('should open the details of the clicked vehicle and highlight it', async () => {
      await clickLine('8');

      expect(panel.content()?.component).toBe(VehicleDetailsPanel);
      expect(store.vehicle()).toEqual(tram);
      expect(highlightedLines()).toEqual(['8']);
    });

    it('should move to another vehicle when it is clicked', async () => {
      await clickLine('8');

      await clickLine('123');

      expect(store.vehicle()).toEqual(bus);
      expect(highlightedLines()).toEqual(['123']);
    });

    it('should refresh the details with every response', async () => {
      await clickLine('8');

      vehicles.next([{ ...tram, delaySeconds: 400 }, bus]);

      expect(store.vehicle()?.delaySeconds).toBe(400);
    });

    it('should keep the panel open when the vehicle is gone', async () => {
      await clickLine('8');

      vehicles.next([bus]);
      await fixture.whenStable();

      expect(panel.content()?.component).toBe(VehicleDetailsPanel);
      expect(store.vehicle()).toEqual(tram);
      expect(store.tracked()).toBe(false);
    });

    it('should count a vehicle hidden by the line filter as still tracked', async () => {
      await clickLine('8');
      TestBed.inject(LineFilterStore).toggle('123');

      vehicles.next([tram, bus]);
      await fixture.whenStable();

      expect(store.tracked()).toBe(true);
    });

    it('should remove the highlight when the panel is closed', async () => {
      await clickLine('8');

      panel.close();
      await fixture.whenStable();

      expect(store.vehicle()).toBeNull();
      expect(highlightedLines()).toEqual([]);
    });

    it('should remove the highlight when the line filter takes the panel over', async () => {
      await clickLine('8');

      element.querySelector<HTMLButtonElement>(`.${LINE_FILTER_CONTROL.buttonClass}`)?.click();
      await fixture.whenStable();

      expect(panel.content()?.title).toBe(LINE_FILTER_TEXT.title);
      expect(highlightedLines()).toEqual([]);
    });
  });
});
