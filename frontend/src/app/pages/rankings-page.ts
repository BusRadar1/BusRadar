import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * A placeholder for the rankings view, so that the navigation works before the numbers exist.
 * The real content needs the stop passages the detector produces (ADR-003).
 */
@Component({
  selector: 'app-rankings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './page.css',
  template: `
    <section class="page">
      <h1>Rankingi</h1>
      <p>
        Tu znajdziesz zestawienia linii od najbardziej do najmniej punktualnych. Ekran jest w
        przygotowaniu.
      </p>
    </section>
  `,
})
export class RankingsPage {}
