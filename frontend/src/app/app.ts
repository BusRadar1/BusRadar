import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';
import { LiveMap } from './live-map/live-map';
import { NavBar } from './nav/nav-bar';
import { PanelHost } from './panel/panel-host';

@Component({
  imports: [LiveMap, NavBar, PanelHost, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly viewOpen = signal(false);
  protected readonly auth = inject(AuthService);

  ngOnInit(): void {
    void this.auth.initialize();
  }
}
