import { NgComponentOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Panel } from './panel';
import { PanelService } from './panel-service';

/** Shows the panel while PanelService has content. Placed once, in the app template. */
@Component({
  selector: 'app-panel-host',
  imports: [NgComponentOutlet, Panel],
  template: `
    @if (panel.content(); as content) {
      <app-panel
        animate.enter="opening"
        animate.leave="closing"
        [title]="content.title"
        (closed)="panel.close()"
      >
        <ng-container *ngComponentOutlet="content.component; inputs: content.inputs" />
      </app-panel>
    }
  `,
})
export class PanelHost {
  protected readonly panel = inject(PanelService);
}
