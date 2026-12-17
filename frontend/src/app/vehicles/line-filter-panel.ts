import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LineFilterStore } from './line-filter-store';

export const LINE_FILTER_TEXT = {
  title: 'Filtr linii',
  search: 'Szukaj linii',
  clear: 'Wyczyść',
  trams: 'Tramwaje',
  buses: 'Autobusy',
  noMatch: 'Żadna linia nie pasuje do wyszukiwania.',
  empty: 'Nie ma teraz żadnych pojazdów na mapie.',
} as const;

interface LineGroup {
  readonly label: string;
  readonly lines: readonly string[];
}

/**
 * The contents of the line filter panel: a search field, a "clear" button and the lines that are on
 * the map right now, trams and buses apart.
 *
 * It only reads and writes LineFilterStore - the map picks the change up from there, so the filter
 * does not need to know anything about Leaflet.
 */
@Component({
  selector: 'app-line-filter-panel',
  templateUrl: './line-filter-panel.html',
  styleUrl: './line-filter-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineFilterPanel {
  protected readonly text = LINE_FILTER_TEXT;
  protected readonly store = inject(LineFilterStore);
  protected readonly search = signal('');

  protected readonly groups = computed<readonly LineGroup[]>(() => {
    const { trams, buses } = this.store.groups();
    const query = this.search().trim().toLowerCase();
    const matching = (lines: readonly string[]): readonly string[] =>
      query === '' ? lines : lines.filter((line) => line.toLowerCase().includes(query));

    return [
      { label: LINE_FILTER_TEXT.trams, lines: matching(trams) },
      { label: LINE_FILTER_TEXT.buses, lines: matching(buses) },
    ].filter((group) => group.lines.length > 0);
  });

  /** Whether the search hid everything, as opposed to there being no vehicles at all. */
  protected readonly noMatch = computed(() => {
    const { trams, buses } = this.store.groups();
    return this.groups().length === 0 && trams.length + buses.length > 0;
  });

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }
}
