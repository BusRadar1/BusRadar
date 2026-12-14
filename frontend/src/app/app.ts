import { Component } from '@angular/core';
import { LiveMap } from './live-map/live-map';
import { PanelHost } from './panel/panel-host';

@Component({
  imports: [LiveMap, PanelHost],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
