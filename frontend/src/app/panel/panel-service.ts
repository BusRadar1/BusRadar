import { Injectable, signal, type Type } from '@angular/core';

export interface PanelContent {
  readonly title: string;
  /** Rendered inside the panel. */
  readonly component: Type<unknown>;
  /** Values for the inputs of `component`, by name. */
  readonly inputs?: Record<string, unknown>;
}

/**
 * Opens the panel over the map from anywhere in the app: a click on a vehicle, the line filter.
 *
 * The panel shows one thing at a time, so opening new content replaces the old one. Features that
 * need to react to closing (for example to drop a highlight) read `content`.
 */
@Injectable({ providedIn: 'root' })
export class PanelService {
  private readonly current = signal<PanelContent | null>(null);

  /** What the panel shows, or `null` when it is closed. */
  readonly content = this.current.asReadonly();

  open(content: PanelContent): void {
    this.current.set(content);
  }

  close(): void {
    this.current.set(null);
  }
}
