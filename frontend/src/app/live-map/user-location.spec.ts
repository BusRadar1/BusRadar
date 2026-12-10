import * as L from 'leaflet';
import { MAP_ZOOM, TRICITY_CENTER } from './map-config';
import { USER_LOCATION, USER_LOCATION_TEXT, UserLocation } from './user-location';

const BRAMA_WYZYNNA = { latitude: 54.3496, longitude: 18.6463 };
const WARSAW = { latitude: 52.2297, longitude: 21.0122 };

function position(coords: { latitude: number; longitude: number }, accuracy = 25) {
  return { coords: { ...coords, accuracy }, timestamp: Date.now() } as GeolocationPosition;
}

function positionError(code: number) {
  return { code, message: 'stub' } as GeolocationPositionError;
}

/** A geolocation that answers only when the test says so, like a browser waiting for the user. */
class StubGeolocation {
  readonly getCurrentPosition = vi.fn(
    (success: PositionCallback, error?: PositionErrorCallback | null) => {
      this.success = success;
      this.error = error ?? undefined;
    },
  );
  private success?: PositionCallback;
  private error?: PositionErrorCallback;

  resolve(answer: GeolocationPosition): void {
    this.success?.(answer);
  }

  reject(answer: GeolocationPositionError): void {
    this.error?.(answer);
  }
}

describe('UserLocation', () => {
  let container: HTMLElement;
  let map: L.Map;
  let geolocation: StubGeolocation;
  let location: UserLocation;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    container.style.width = '800px';
    container.style.height = '600px';
    document.body.append(container);
    map = L.map(container).setView(TRICITY_CENTER, MAP_ZOOM.initial);
    geolocation = new StubGeolocation();
    location = new UserLocation(geolocation as unknown as Geolocation).addTo(map);
  });

  afterEach(() => {
    location.remove();
    map.remove();
    container.remove();
    vi.useRealTimers();
  });

  function button(): HTMLButtonElement {
    return container.querySelector<HTMLButtonElement>(`.${USER_LOCATION.buttonClass}`)!;
  }

  function message(): HTMLElement {
    return container.querySelector<HTMLElement>(`.${USER_LOCATION.messageClass}`)!;
  }

  function dot(): Element | null {
    return container.querySelector(`.${USER_LOCATION.dotClass}`);
  }

  it('should show a labelled button on the map', () => {
    expect(button().getAttribute('aria-label')).toBe(USER_LOCATION_TEXT.button);
    expect(message().hidden).toBe(true);
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('should centre the map on the user and show a dot with an accuracy circle', () => {
    button().click();
    geolocation.resolve(position(BRAMA_WYZYNNA, 30));

    expect(map.getCenter().lat).toBeCloseTo(BRAMA_WYZYNNA.latitude, 4);
    expect(map.getCenter().lng).toBeCloseTo(BRAMA_WYZYNNA.longitude, 4);
    expect(map.getZoom()).toBe(USER_LOCATION.minZoom);
    expect(dot()).not.toBeNull();
    expect(container.querySelector(`.${USER_LOCATION.accuracyClass}`)).not.toBeNull();
    expect(message().hidden).toBe(true);
  });

  it('should keep a closer zoom the user has already chosen', () => {
    map.setZoom(MAP_ZOOM.max, { animate: false });

    button().click();
    geolocation.resolve(position(BRAMA_WYZYNNA));

    expect(map.getZoom()).toBe(MAP_ZOOM.max);
  });

  it('should keep one dot when the location is asked for again', () => {
    button().click();
    geolocation.resolve(position(BRAMA_WYZYNNA));
    button().click();
    geolocation.resolve(position(BRAMA_WYZYNNA));

    expect(container.querySelectorAll(`.${USER_LOCATION.dotClass}`)).toHaveLength(1);
  });

  it('should disable the button while waiting for the browser', () => {
    button().click();

    expect(button().disabled).toBe(true);
    expect(button().getAttribute('aria-busy')).toBe('true');

    geolocation.resolve(position(BRAMA_WYZYNNA));

    expect(button().disabled).toBe(false);
  });

  it('should not move the map for a position outside Tricity', () => {
    const before = map.getCenter();

    button().click();
    geolocation.resolve(position(WARSAW));

    expect(map.getCenter()).toEqual(before);
    expect(dot()).toBeNull();
    expect(message().hidden).toBe(false);
    expect(message().textContent).toBe(USER_LOCATION_TEXT.outsideTricity);
  });

  it('should explain a denied permission and work again on the next try', () => {
    button().click();
    geolocation.reject(positionError(1));

    expect(message().textContent).toBe(USER_LOCATION_TEXT.denied);
    expect(button().disabled).toBe(false);

    button().click();
    geolocation.resolve(position(BRAMA_WYZYNNA));

    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(dot()).not.toBeNull();
    expect(message().hidden).toBe(true);
  });

  it('should show a general message for other errors', () => {
    button().click();
    geolocation.reject(positionError(3)); // TIMEOUT

    expect(message().textContent).toBe(USER_LOCATION_TEXT.failed);
  });

  it('should hide a message after a few seconds', () => {
    button().click();
    geolocation.reject(positionError(2)); // POSITION_UNAVAILABLE

    vi.advanceTimersByTime(USER_LOCATION.messageMs);

    expect(message().hidden).toBe(true);
  });

  it('should say so when the browser has no geolocation', () => {
    location.remove();
    location = new UserLocation(undefined).addTo(map);

    button().click();

    expect(message().textContent).toBe(USER_LOCATION_TEXT.unsupported);
  });

  it('should ignore a position that arrives after the control was removed', () => {
    button().click();
    location.remove();

    expect(() => geolocation.resolve(position(BRAMA_WYZYNNA))).not.toThrow();
    expect(dot()).toBeNull();
  });
});
