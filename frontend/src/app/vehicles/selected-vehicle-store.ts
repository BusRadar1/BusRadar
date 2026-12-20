import { computed, Injectable, signal } from '@angular/core';
import type { Vehicle } from './vehicle';

interface Selection {
  readonly vehicle: Vehicle;
  readonly tracked: boolean;
}

/**
 * The vehicle picked on the map, shared by the details panel and the highlight on its marker.
 *
 * The last known data stay after the vehicle is gone, so the panel can still say which vehicle it
 * was. If the vehicle comes back, the selection follows it again.
 */
@Injectable({ providedIn: 'root' })
export class SelectedVehicleStore {
  private readonly selection = signal<Selection | null>(null);

  /** The latest data of the selected vehicle, or `null` when none is selected. */
  readonly vehicle = computed(() => this.selection()?.vehicle ?? null);
  /** Changes only with the selection, not on every poll, so the highlight can depend on it. */
  readonly vehicleId = computed(() => this.vehicle()?.vehicleId ?? null);
  /** Whether the selected vehicle was in the latest poll. */
  readonly tracked = computed(() => this.selection()?.tracked ?? false);

  select(vehicle: Vehicle): void {
    this.selection.set({ vehicle, tracked: true });
  }

  clear(): void {
    this.selection.set(null);
  }

  /**
   * Takes the latest poll. It must come before the line filter: a vehicle hidden by the filter is
   * still tracked.
   */
  refresh(vehicles: readonly Vehicle[]): void {
    const selection = this.selection();
    if (!selection) {
      return;
    }
    const latest = vehicles.find(({ vehicleId }) => vehicleId === selection.vehicle.vehicleId);
    this.selection.set({ vehicle: latest ?? selection.vehicle, tracked: latest !== undefined });
  }
}
