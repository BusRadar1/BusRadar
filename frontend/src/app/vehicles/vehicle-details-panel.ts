import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { SelectedVehicleStore } from './selected-vehicle-store';
import { formatDelay, formatUpdatedAgo } from './vehicle-format';

export const VEHICLE_DETAILS_TEXT = {
  title: 'Szczegóły pojazdu',
  delay: 'Opóźnienie',
  speed: 'Prędkość',
  code: 'Pojazd',
  gone: 'Ten pojazd nie jest już śledzony. Poniżej ostatnie znane dane.',
} as const;

const AGE_REFRESH_MS = 1000;

/**
 * The contents of the panel opened by a click on a vehicle: where it goes, its delay, speed and
 * code, and how old the position is.
 *
 * It only reads SelectedVehicleStore. The line and headsign are here and not in the panel title,
 * because a vehicle can start another trip while the panel is open.
 */
@Component({
  selector: 'app-vehicle-details-panel',
  templateUrl: './vehicle-details-panel.html',
  styleUrl: './vehicle-details-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleDetailsPanel {
  protected readonly text = VEHICLE_DETAILS_TEXT;
  protected readonly store = inject(SelectedVehicleStore);
  private readonly now = signal(Date.now());

  protected readonly delay = computed(() => formatDelay(this.store.vehicle()?.delaySeconds ?? NaN));
  protected readonly updatedAgo = computed(() =>
    formatUpdatedAgo(this.store.vehicle()?.readAt ?? '', this.now()),
  );

  constructor() {
    // Counts on its own rather than with the polls, so the age keeps growing when they fail.
    interval(AGE_REFRESH_MS)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.now.set(Date.now()));
  }
}
