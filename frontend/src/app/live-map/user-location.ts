import * as L from 'leaflet';
import { TRICITY_BOUNDS } from './map-config';

export const USER_LOCATION = {
  controlClass: 'user-location',
  buttonClass: 'user-location__button',
  messageClass: 'user-location__message',
  dotClass: 'user-location__dot',
  accuracyClass: 'user-location__accuracy',
  /** The map zooms in at least this far when it centres on the user. */
  minZoom: 15,
  /** How long a message stays visible, in ms. */
  messageMs: 5000,
} as const;

export const USER_LOCATION_TEXT = {
  button: 'Pokaż moją lokalizację',
  outsideTricity: 'Jesteś poza Trójmiastem, mapa pokazuje tylko Trójmiasto.',
  denied: 'Brak zgody na lokalizację. Możesz ją włączyć w ustawieniach przeglądarki.',
  failed: 'Nie udało się ustalić lokalizacji. Spróbuj ponownie.',
  unsupported: 'Ta przeglądarka nie udostępnia lokalizacji.',
} as const;

// GeolocationPositionError.PERMISSION_DENIED, as a literal: jsdom has no GeolocationPositionError.
const PERMISSION_DENIED = 1;

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 30_000,
};

// Lucide "locate-fixed" (ISC licence, https://lucide.dev/license). A constant, so it is safe as markup.
const LOCATE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
  'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/>' +
  '<line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/>' +
  '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>';

/**
 * A "my location" button on the map. A click asks the browser for the position once; inside
 * Tricity the map centres on it and shows a dot with an accuracy circle, otherwise a short message
 * explains why it did not move.
 *
 * The position is used only to draw on the map. It is never stored or sent anywhere.
 */
export class UserLocation {
  private readonly control = new L.Control({ position: 'topleft' });
  private readonly marks = L.layerGroup();
  private button?: HTMLButtonElement;
  private message?: HTMLElement;
  private messageTimer?: ReturnType<typeof setTimeout>;
  private map?: L.Map;

  /** `geolocation` is `navigator.geolocation` in the app, and a stub in tests. */
  constructor(
    private readonly geolocation: Geolocation | undefined = globalThis.navigator?.geolocation,
  ) {
    this.control.onAdd = () => this.createControl();
  }

  addTo(map: L.Map): this {
    this.map = map;
    this.control.addTo(map);
    this.marks.addTo(map);
    return this;
  }

  remove(): void {
    clearTimeout(this.messageTimer);
    this.control.remove();
    this.marks.remove();
    this.marks.clearLayers();
    this.map = undefined;
  }

  private createControl(): HTMLElement {
    const container = L.DomUtil.create('div', `${USER_LOCATION.controlClass} leaflet-bar`);

    const button = L.DomUtil.create('button', USER_LOCATION.buttonClass, container);
    button.type = 'button';
    button.title = USER_LOCATION_TEXT.button;
    button.setAttribute('aria-label', USER_LOCATION_TEXT.button);
    button.innerHTML = LOCATE_ICON;
    button.addEventListener('click', () => this.locate());

    const message = L.DomUtil.create('div', USER_LOCATION.messageClass, container);
    message.setAttribute('role', 'status');
    message.hidden = true;

    // Clicks and scrolls on the control must not pan or zoom the map under it.
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);

    this.button = button;
    this.message = message;
    return container;
  }

  private locate(): void {
    if (!this.geolocation) {
      this.showMessage(USER_LOCATION_TEXT.unsupported);
      return;
    }
    this.setBusy(true);
    this.geolocation.getCurrentPosition(
      (position) => this.onPosition(position),
      (error) => this.onError(error),
      POSITION_OPTIONS,
    );
  }

  private onPosition(position: GeolocationPosition): void {
    this.setBusy(false);
    const map = this.map;
    if (!map) {
      return; // removed while the browser was looking for the position
    }

    const { latitude, longitude, accuracy } = position.coords;
    const here = L.latLng(latitude, longitude);
    if (!L.latLngBounds(TRICITY_BOUNDS).contains(here)) {
      this.showMessage(USER_LOCATION_TEXT.outsideTricity);
      return;
    }

    this.hideMessage();
    this.marks.clearLayers();
    L.circle(here, {
      radius: accuracy,
      className: USER_LOCATION.accuracyClass,
      interactive: false,
    }).addTo(this.marks);
    L.circleMarker(here, {
      radius: 7,
      className: USER_LOCATION.dotClass,
      interactive: false,
    }).addTo(this.marks);
    map.setView(here, Math.max(map.getZoom(), USER_LOCATION.minZoom));
  }

  private onError(error: GeolocationPositionError): void {
    this.setBusy(false);
    if (!this.map) {
      return;
    }
    this.showMessage(
      error.code === PERMISSION_DENIED ? USER_LOCATION_TEXT.denied : USER_LOCATION_TEXT.failed,
    );
  }

  private setBusy(busy: boolean): void {
    if (this.button) {
      // Disabled while waiting, so a second click does not start a second request.
      this.button.disabled = busy;
      this.button.setAttribute('aria-busy', String(busy));
    }
  }

  private showMessage(text: string): void {
    if (!this.message) {
      return;
    }
    this.message.textContent = text;
    this.message.hidden = false;
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.hideMessage(), USER_LOCATION.messageMs);
  }

  private hideMessage(): void {
    clearTimeout(this.messageTimer);
    if (this.message) {
      this.message.hidden = true;
      this.message.textContent = '';
    }
  }
}
