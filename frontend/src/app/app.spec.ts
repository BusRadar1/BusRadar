import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import * as L from 'leaflet';
import { EMPTY } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './auth.service';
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

  it('should show a single map and the guest sign-in button on the empty path', () => {
    expect(element().querySelectorAll('app-live-map')).toHaveLength(1);
    expect(element().querySelector('app-live-map .leaflet-container')).toBeTruthy();
    expect(element().querySelector('.auth-controls button')?.textContent).toBe('Zaloguj');
    expect(element().querySelector('.test-view')).toBeNull();
    expect(element().querySelector('app-live-map')?.hasAttribute('inert')).toBe(false);
  });

  it('should keep one navigation bar over the map and over an open view', async () => {
    expect(element().querySelectorAll('app-nav-bar')).toHaveLength(1);

    await navigate('/test-view');

    expect(element().querySelectorAll('app-nav-bar')).toHaveLength(1);
  });

  it('should redirect an unknown path to the map', async () => {
    await navigate('/no-such-page');

    expect(router.url).toBe('/');
  });

  it('should open a view on top of the map and make the map inert', async () => {
    const map = leafletMap();

    await navigate('/test-view');

    expect(element().querySelector('.shell__view .test-view')).toBeTruthy();
    expect(element().querySelector('.auth-controls')).toBeNull();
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
