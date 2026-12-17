import * as L from 'leaflet';

export const LINE_FILTER_CONTROL = {
  controlClass: 'line-filter-control',
  buttonClass: 'line-filter-control__button',
  countClass: 'line-filter-control__count',
} as const;

export const LINE_FILTER_CONTROL_TEXT = {
  button: 'Filtr linii',
  /** Read out instead of the plain label once lines are selected. */
  selected: (count: number) => `Filtr linii, wybranych linii: ${count}`,
} as const;

// Lucide "filter" (ISC licence, https://lucide.dev/license). A constant, so it is safe as markup.
const FILTER_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
  'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3' +
  'H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/></svg>';

/**
 * The filter button on the map. A click opens the line filter in the panel; the badge on it says
 * how many lines are selected, so the state is visible with the panel closed.
 *
 * A Leaflet control rather than an element in the template, for the same reason as the location
 * button: Leaflet then keeps it in its corner, out of the way of the attribution and the zoom.
 */
export class LineFilterControl {
  private readonly control = new L.Control({ position: 'topleft' });
  private button?: HTMLButtonElement;
  private badge?: HTMLElement;

  constructor(private readonly onOpen: () => void) {
    this.control.onAdd = () => this.createControl();
  }

  addTo(map: L.Map): this {
    this.control.addTo(map);
    return this;
  }

  remove(): void {
    this.control.remove();
    this.button = undefined;
    this.badge = undefined;
  }

  /** Shows the number of selected lines, or nothing at all while the map shows every line. */
  setCount(count: number): void {
    if (!this.button || !this.badge) {
      return;
    }
    const label =
      count === 0 ? LINE_FILTER_CONTROL_TEXT.button : LINE_FILTER_CONTROL_TEXT.selected(count);
    this.button.title = label;
    this.button.setAttribute('aria-label', label);
    this.badge.textContent = String(count);
    this.badge.hidden = count === 0;
  }

  private createControl(): HTMLElement {
    const container = L.DomUtil.create('div', `${LINE_FILTER_CONTROL.controlClass} leaflet-bar`);

    const button = L.DomUtil.create('button', LINE_FILTER_CONTROL.buttonClass, container);
    button.type = 'button';
    button.title = LINE_FILTER_CONTROL_TEXT.button;
    button.setAttribute('aria-label', LINE_FILTER_CONTROL_TEXT.button);
    button.innerHTML = FILTER_ICON;
    button.addEventListener('click', () => this.onOpen());

    // The count is part of the button, so a screen reader reads it with the label above, not twice.
    const badge = L.DomUtil.create('span', LINE_FILTER_CONTROL.countClass, button);
    badge.setAttribute('aria-hidden', 'true');
    badge.hidden = true;

    // Clicks and scrolls on the control must not pan or zoom the map under it.
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);

    this.button = button;
    this.badge = badge;
    return container;
  }
}
