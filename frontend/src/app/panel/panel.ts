import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, ElementRef, inject, input, output, signal } from '@angular/core';

// Heights of the bottom sheet as parts of the screen height. The first two are mirrored in
// panel.css. A sheet released below CLOSE_BELOW closes, otherwise it takes the nearer height.
const PEEK = 0.36;
const EXPANDED = 0.85;
const CLOSE_BELOW = 0.2;

// A finger is never perfectly still: a shorter movement is a tap.
const MIN_DRAG_PX = 6;

/**
 * A panel over the map with a title, a close button and projected content: a bottom sheet on a
 * phone, a card on the right side on desktop. The difference is only in panel.css.
 *
 * It does not decide what it shows or when: PanelHost does, from PanelService.
 *
 * Focus moves to the title when the panel opens, stays inside while tabbing, and goes back to where
 * it was when the panel closes. The map is not blocked: it still reacts to the mouse and touch.
 */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  hostDirectives: [CdkTrapFocus],
  host: {
    role: 'dialog',
    'aria-labelledby': 'panel-title',
    '[class.expanded]': 'expanded()',
    '[class.dragging]': 'dragHeight() !== null',
    '[style.height.px]': 'dragHeight()',
    // On the document, because the focus can be on the map while the panel is open.
    '(document:keydown.escape)': 'closed.emit()',
  },
})
export class Panel {
  readonly title = input.required<string>();
  readonly closed = output<void>();

  /** Whether the bottom sheet is at its full height. Has no effect on desktop. */
  protected readonly expanded = signal(false);
  /** Height of the sheet in pixels while it is dragged, otherwise `null`. */
  protected readonly dragHeight = signal<number | null>(null);

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private dragStart: { readonly y: number; readonly height: number } | null = null;
  private dragged = false;

  constructor() {
    inject(CdkTrapFocus).autoCapture = true;
  }

  protected toggle(event: MouseEvent): void {
    // A mouse drag also ends with a click. A click from the keyboard has `detail` 0.
    if (this.dragged && event.detail > 0) {
      return;
    }
    this.expanded.update((expanded) => !expanded);
  }

  // Pointer events instead of the CDK drag-drop: it moves an element, while the sheet changes its
  // height, and it would add 40 kB to the initial bundle.
  protected startDrag(event: PointerEvent): void {
    // Keeps the events coming when the pointer leaves the handle.
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dragStart = { y: event.clientY, height: this.element.offsetHeight };
    this.dragged = false;
  }

  protected drag(event: PointerEvent): void {
    if (!this.dragStart) {
      return;
    }
    const distance = this.dragStart.y - event.clientY;
    if (!this.dragged && Math.abs(distance) < MIN_DRAG_PX) {
      return;
    }
    this.dragged = true;
    const height = this.dragStart.height + distance;
    this.dragHeight.set(Math.min(Math.max(height, 0), EXPANDED * window.innerHeight));
  }

  protected endDrag(): void {
    const height = this.dragHeight();
    this.dragStart = null;
    if (height === null) {
      return;
    }
    const part = height / window.innerHeight;
    if (part < CLOSE_BELOW) {
      // The height stays as it is, so that the sheet slides out from where it was released.
      this.closed.emit();
      return;
    }
    this.expanded.set(part > (PEEK + EXPANDED) / 2);
    this.dragHeight.set(null);
  }

  /** The browser took the gesture over (for example a system swipe): back to the last height. */
  protected cancelDrag(): void {
    this.dragStart = null;
    this.dragHeight.set(null);
  }
}
