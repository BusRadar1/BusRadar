import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * A placeholder for the statistics view, so that the navigation works before the numbers exist.
 * The real content needs the stop passages the detector produces (ADR-003).
 */
@Component({
  selector: 'app-stats-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.css',
  template: `
    <section class="page">
      <h1>Statystyki</h1>
      <p>
        Tu pokażemy, które linie i przystanki spóźniają się najczęściej. Zbieramy już dane o
        przejazdach — ekran pojawi się, gdy będzie z czego liczyć.
      </p>
    </section>
  `,
})
export class StatsPage {}
