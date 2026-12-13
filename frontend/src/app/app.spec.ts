import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { EMPTY } from 'rxjs';
import { App } from './app';
import { AuthService } from './auth.service';
import { CLEAN_LAYER_FACTORY } from './live-map/base-layers';
import { VehiclesApi } from './vehicles/vehicles-api';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: AuthService,
          useValue: {
            initialize: () => Promise.resolve(),
            initialized: signal(true),
            authenticated: signal(false),
            error: signal(''),
          },
        },
        { provide: CLEAN_LAYER_FACTORY, useValue: () => Promise.resolve(L.layerGroup()) },
        { provide: VehiclesApi, useValue: { getVehicles: () => EMPTY } },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the live map and sign-in button for a guest', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-live-map')).toBeTruthy();
    expect(compiled.querySelector('.auth-controls button')?.textContent).toBe('Zaloguj');
  });
});
