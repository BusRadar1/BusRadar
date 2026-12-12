import { Component, input, output } from '@angular/core';

/**
 * A panel over the map with a title, a close button and projected content. It does not decide what
 * it shows or when: PanelHost does, from PanelService.
 */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  host: {
    role: 'dialog',
    'aria-labelledby': 'panel-title',
  },
})
export class Panel {
  readonly title = input.required<string>();
  readonly closed = output<void>();
}
