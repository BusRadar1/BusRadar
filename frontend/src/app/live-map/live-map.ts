import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  PendingTasks,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import * as L from 'leaflet';
import { VehiclesApi } from '../vehicles/vehicles-api';
import { pollVehicles } from '../vehicles/vehicles-poll';
import { CLEAN_LAYER_FACTORY, createOsmLayer } from './base-layers';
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
  private readonly vehicles = new VehicleLayer();
  private readonly userLocation = new UserLocation();
  private map?: L.Map;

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
    void this.pendingTasks.run(() => this.addBaseLayers(map));

    pollVehicles(this.vehiclesApi)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((vehicles) => this.vehicles.update(vehicles));
  }

  ngOnDestroy(): void {
    this.vehicles.remove();
    this.userLocation.remove();
    this.map?.remove();
    this.map = undefined;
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
