import { Component, inject, OnInit } from '@angular/core';
import { AuthService } from './auth.service';
import { LiveMap } from './live-map/live-map';

@Component({
  imports: [LiveMap],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);

  ngOnInit(): void {
    void this.auth.initialize();
  }
}
