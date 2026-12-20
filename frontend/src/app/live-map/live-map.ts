import {
  AfterViewInit,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  PendingTasks,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import * as L from 'leaflet';
import { PanelService } from '../panel/panel-service';
import { filterVehicles } from '../vehicles/line-filter';
import { LINE_FILTER_TEXT, LineFilterPanel } from '../vehicles/line-filter-panel';
import { LineFilterStore } from '../vehicles/line-filter-store';
import { SelectedVehicleStore } from '../vehicles/selected-vehicle-store';
import type { Vehicle } from '../vehicles/vehicle';
import { VEHICLE_DETAILS_TEXT, VehicleDetailsPanel } from '../vehicles/vehicle-details-panel';
import { vehicleStatus } from '../vehicles/vehicle-status';
import { VehiclesApi } from '../vehicles/vehicles-api';
import { pollVehicles } from '../vehicles/vehicles-poll';
import { CLEAN_LAYER_FACTORY, createOsmLayer } from './base-layers';
import { LineFilterControl } from './line-filter-control';
import { BASE_MAPS, MAP_ZOOM, TRICITY_BOUNDS, TRICITY_CENTER } from './map-config';
import { UserLocation } from './user-location';
import { VehicleLayer } from './vehicle-layer';

@Component({
  selector: 'app-live-map',
  templateUrl: './live-map.html',
  styleUrl: './live-map.css',
})
export class LiveMap implements AfterViewInit, OnDestroy {
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly createCleanLayer = inject(CLEAN_LAYER_FACTORY);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly vehiclesApi = inject(VehiclesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly panel = inject(PanelService);
  private readonly lineFilter = inject(LineFilterStore);
  private readonly selectedVehicle = inject(SelectedVehicleStore);
  private readonly vehicles = new VehicleLayer((vehicle) => this.openDetails(vehicle));
  private readonly userLocation = new UserLocation();
  private readonly filterControl = new LineFilterControl(() => this.openLineFilter());
  /** The latest poll, kept so that a change of the filter can be applied without waiting for one. */
  private latest: readonly Vehicle[] = [];
  private map?: L.Map;

  constructor() {
    effect(() => {
      const selected = this.lineFilter.selected();
      this.filterControl.setCount(selected.length);
      if (this.map) {
        // The layer drops every marker that is not in the list it is given, so the vehicles of a
        // line that just left the filter leave the map at once instead of after the next poll.
        this.vehicles.update(filterVehicles(this.latest, selected));
      }
    });
    effect(() => this.vehicles.setSelected(this.selectedVehicle.vehicleId()));
    effect(() => {
      // Closing the panel or opening something else in it ends the selection.
      if (this.panel.content()?.component !== VehicleDetailsPanel) {
        this.selectedVehicle.clear();
      }
    });
  }

  ngAfterViewInit(): void {
    const map = L.map(this.container().nativeElement, {
      maxBounds: TRICITY_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: MAP_ZOOM.min,
      maxZoom: MAP_ZOOM.max,
    }).setView(TRICITY_CENTER, MAP_ZOOM.initial);
    this.map = map;

    // The vehicles sit in Leaflet's marker pane, which is above every base layer, so they stay
    // visible and untouched when the base map is switched in the layer control.
    this.vehicles.addTo(map);
    this.userLocation.addTo(map);
    this.filterControl.addTo(map);
    this.filterControl.setCount(this.lineFilter.selected().length);
    void this.pendingTasks.run(() => this.addBaseLayers(map));

    pollVehicles(this.vehiclesApi)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((vehicles) => this.show(vehicles));
  }

  ngOnDestroy(): void {
    this.filterControl.remove();
    this.vehicles.remove();
    this.userLocation.remove();
    this.map?.remove();
    this.map = undefined;
  }

  private show(vehicles: readonly Vehicle[]): void {
    const now = Date.now();
    // A vehicle whose last position is too old never reaches the map, so its line must not reach
    // the filter either: the tracking service keeps reporting a fleet that has finished for the day.
    const onMap = vehicles.filter((vehicle) => vehicleStatus(vehicle, now) !== 'expired');

    this.latest = onMap;
    this.selectedVehicle.refresh(onMap);
    // The filter offers the lines that are out there right now, which only the poll knows.
    this.lineFilter.setVehiclesOnMap(onMap);
    this.vehicles.update(filterVehicles(onMap, this.lineFilter.selected()), now);
  }

  private openLineFilter(): void {
    this.panel.open({ title: LINE_FILTER_TEXT.title, component: LineFilterPanel });
  }

  private openDetails(vehicle: Vehicle): void {
    this.selectedVehicle.select(vehicle);
    this.panel.open({ title: VEHICLE_DETAILS_TEXT.title, component: VehicleDetailsPanel });
  }

  // The clean map is the default. The standard OpenStreetMap map is the second choice in the
  // layer control, and the fallback when the clean map cannot be created (no network, no WebGL).
  private async addBaseLayers(map: L.Map): Promise<void> {
    const osm = createOsmLayer();
    let clean: L.Layer;

    try {
      clean = await this.createCleanLayer();
    } catch (error) {
      console.error('The clean map is not available, falling back to OpenStreetMap.', error);
      if (this.map === map) {
        osm.addTo(map);
      }
      return;
    }

    if (this.map !== map) {
      return; // the component was destroyed while the layer was loading
    }
    clean.addTo(map);
    L.control.layers({ [BASE_MAPS.clean.label]: clean, [BASE_MAPS.osm.label]: osm }).addTo(map);
  }
}
