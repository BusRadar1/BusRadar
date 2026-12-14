import { Component, inject, OnInit } from '@angular/core';
import { AuthService } from './auth.service';
import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LiveMap } from './live-map/live-map';
import { PanelHost } from './panel/panel-host';

@Component({
  imports: [LiveMap, PanelHost, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);

  ngOnInit(): void {
    void this.auth.initialize();
  }
export class App {
  protected readonly viewOpen = signal(false);
}
