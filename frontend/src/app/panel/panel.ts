import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, inject, input, output, signal } from '@angular/core';

/**
 * A panel over the map with a title, a close button and projected content: a bottom sheet on a
 * phone, a card on the right side on desktop. The difference is only in panel.css.
 *
 * It does not decide what it shows or when: PanelHost does, from PanelService.
 *
 * Focus moves to the title when the panel opens, stays inside while tabbing, and goes back to where
 * it was when the panel closes. The map is not blocked: it still reacts to the mouse and touch.
 */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  hostDirectives: [CdkTrapFocus],
  host: {
    role: 'dialog',
    'aria-labelledby': 'panel-title',
    '[class.expanded]': 'expanded()',
    // On the document, because the focus can be on the map while the panel is open.
    '(document:keydown.escape)': 'closed.emit()',
  },
})
export class Panel {
  readonly title = input.required<string>();
  readonly closed = output<void>();

  /** Whether the bottom sheet is at its full height. Has no effect on desktop. */
  protected readonly expanded = signal(false);

  constructor() {
    inject(CdkTrapFocus).autoCapture = true;
  }

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
