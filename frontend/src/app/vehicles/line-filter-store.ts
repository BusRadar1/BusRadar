import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  compareLines,
  formatLines,
  groupLines,
  type LineGroups,
  LINES_PARAM,
  linesOf,
  parseLines,
  sameLines,
} from './line-filter';
import type { Vehicle } from './vehicle';

/**
 * Which lines the map shows, kept in the `lines` query parameter.
 *
 * The URL is the shared truth: a link such as `/?lines=8,122` opens with those lines selected and
 * a reload keeps them. The signal is kept in step with the parameter in both directions - the
 * subscription covers a reload, a pasted link and back/forward, while every change made here
 * writes the parameter back.
 */
@Injectable({ providedIn: 'root' })
export class LineFilterStore {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly selectedLines = signal<readonly string[]>([]);
  private readonly linesOnMap = signal<readonly string[]>([]);

  /** The selected lines, sorted. Empty means no filter: the map shows everything. */
  readonly selected = this.selectedLines.asReadonly();
  /** How many lines are selected, for the badge on the filter button. */
  readonly count = computed(() => this.selectedLines().length);
  /** The lines the filter offers, split into trams and buses. */
  readonly groups = computed<LineGroups>(() =>
    // The lines on the map, plus any selected line that is not out right now (a shared link can
    // name one, or its last vehicle finished for the day). Leaving those out would filter the map
    // while giving no way to untick them.
    groupLines([...new Set([...this.linesOnMap(), ...this.selectedLines()])]),
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const lines = parseLines(params.get(LINES_PARAM));
      if (!sameLines(lines, this.selectedLines())) {
        this.selectedLines.set(lines);
      }
    });
  }

  isSelected(line: string): boolean {
    return this.selectedLines().includes(line);
  }

  /** Adds a line to the selection, or takes it out when it is already there. */
  toggle(line: string): void {
    const selected = this.selectedLines();
    this.write(
      selected.includes(line) ? selected.filter((other) => other !== line) : [...selected, line],
    );
  }

  /** Back to showing every line. */
  clear(): void {
    if (this.selectedLines().length > 0) {
      this.write([]);
    }
  }

  /** The latest poll, so the filter can offer the lines that are actually out there right now. */
  setVehiclesOnMap(vehicles: readonly Vehicle[]): void {
    const lines = linesOf(vehicles);
    if (!sameLines(lines, this.linesOnMap())) {
      this.linesOnMap.set(lines);
    }
  }

  private write(lines: readonly string[]): void {
    const sorted = [...new Set(lines)].sort(compareLines);
    this.selectedLines.set(sorted);
    // merge keeps any other parameter. replaceUrl keeps ticking lines out of the history, so the
    // back button leaves the map instead of walking back through every tick.
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [LINES_PARAM]: formatLines(sorted) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
