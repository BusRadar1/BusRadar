import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { EMPTY } from 'rxjs';
import { App } from './app';
import { AuthService } from './auth.service';
import { CLEAN_LAYER_FACTORY } from './live-map/base-layers';
import { VehiclesApi } from './vehicles/vehicles-api';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import * as L from 'leaflet';
import { EMPTY } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { CLEAN_LAYER_FACTORY } from './live-map/base-layers';
import { LiveMap } from './live-map/live-map';
import { VehiclesApi } from './vehicles/vehicles-api';

@Component({ template: '<p class="test-view">a view</p>' })
class TestView {}

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let router: Router;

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
        provideRouter([{ path: 'test-view', component: TestView }, ...routes]),
        { provide: CLEAN_LAYER_FACTORY, useValue: () => Promise.resolve(L.layerGroup()) },
        { provide: VehiclesApi, useValue: { getVehicles: () => EMPTY } },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/');
    await fixture.whenStable();
  });

  it('should render the live map and sign-in button for a guest', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-live-map')).toBeTruthy();
    expect(compiled.querySelector('.auth-controls button')?.textContent).toBe('Zaloguj');
  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function leafletMap(): L.Map {
    return fixture.debugElement.query(By.directive(LiveMap)).componentInstance['map'] as L.Map;
  }

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await fixture.whenStable();
  }

  it('should show only the map on the empty path', () => {
    expect(element().querySelector('app-live-map .leaflet-container')).toBeTruthy();
    expect(element().querySelector('.test-view')).toBeNull();
    expect(element().querySelector('app-live-map')?.hasAttribute('inert')).toBe(false);
  });

  it('should redirect an unknown path to the map', async () => {
    await navigate('/no-such-page');

    expect(router.url).toBe('/');
  });

  it('should open a view on top of the map and make the map inert', async () => {
    const map = leafletMap();

    await navigate('/test-view');

    expect(element().querySelector('.shell__view .test-view')).toBeTruthy();
    expect(element().querySelector('app-live-map')?.hasAttribute('inert')).toBe(true);
    expect(leafletMap()).toBe(map);
  });

  it('should keep the same map, zoom and centre after leaving a view', async () => {
    const map = leafletMap();
    map.setView([54.4, 18.6], 15, { animate: false });

    await navigate('/test-view');
    await navigate('/');

    expect(leafletMap()).toBe(map);
    expect(map.getZoom()).toBe(15);
    expect(map.getCenter().lat).toBeCloseTo(54.4);
    expect(map.getCenter().lng).toBeCloseTo(18.6);
    expect(element().querySelector('.test-view')).toBeNull();
    expect(element().querySelector('app-live-map')?.hasAttribute('inert')).toBe(false);
  });
});
