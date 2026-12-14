import { InteractivityChecker } from '@angular/cdk/a11y';
import { Component, input } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { PanelHost } from './panel-host';
import { PanelService } from './panel-service';

@Component({ template: 'Line {{ line() }}' })
class Details {
  readonly line = input('');
}

describe('PanelHost', () => {
  let fixture: ComponentFixture<PanelHost>;
  let panel: PanelService;

  beforeEach(() => {
    // jsdom has no layout, so the CDK would treat every element as invisible and never focus it.
    vi.spyOn(TestBed.inject(InteractivityChecker), 'isVisible').mockReturnValue(true);
    fixture = TestBed.createComponent(PanelHost);
    panel = TestBed.inject(PanelService);
  });

  function panelElement(): HTMLElement | null {
    return fixture.nativeElement.querySelector('app-panel');
  }

  async function open(title = 'Vehicle', line = '123'): Promise<void> {
    panel.open({ title, component: Details, inputs: { line } });
    await fixture.whenStable();
  }

  it('should show nothing until the panel is opened', async () => {
    await fixture.whenStable();

    expect(panelElement()).toBeNull();
  });

  it('should show the title and the content with its inputs', async () => {
    await open('Vehicle', '123');

    expect(panelElement()?.querySelector('h2')?.textContent).toBe('Vehicle');
    expect(panelElement()?.textContent).toContain('Line 123');
  });

  it('should show the new content when something else is opened', async () => {
    await open('Vehicle', '123');

    await open('Another vehicle', '8');

    expect(panelElement()?.querySelector('h2')?.textContent).toBe('Another vehicle');
    expect(panelElement()?.textContent).toContain('Line 8');
    expect(panelElement()?.textContent).not.toContain('Line 123');
  });

  it('should close with the close button', async () => {
    await open();

    panelElement()?.querySelector<HTMLButtonElement>('button[aria-label="Zamknij panel"]')?.click();
    await fixture.whenStable();

    expect(panelElement()).toBeNull();
    expect(panel.content()).toBeNull();
  });

  it('should close with Escape, wherever the focus is', async () => {
    await open();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(panelElement()).toBeNull();
  });

  it('should open low and change its height with the handle', async () => {
    await open();
    const handle = panelElement()?.querySelector<HTMLButtonElement>('.handle');
    expect(panelElement()?.classList).not.toContain('expanded');
    expect(handle?.getAttribute('aria-label')).toBe('Rozwiń panel');

    handle?.click();
    await fixture.whenStable();
    expect(panelElement()?.classList).toContain('expanded');
    expect(handle?.getAttribute('aria-label')).toBe('Zwiń panel');

    handle?.click();
    await fixture.whenStable();
    expect(panelElement()?.classList).not.toContain('expanded');
  });

  describe('dragging the handle', () => {
    const SCREEN = 1000;

    beforeEach(async () => {
      vi.stubGlobal('innerHeight', SCREEN);
      await open();
      // jsdom has neither layout nor pointer capture.
      vi.spyOn(panelElement()!, 'offsetHeight', 'get').mockReturnValue(360);
      handle().setPointerCapture = vi.fn();
    });

    afterEach(() => vi.unstubAllGlobals());

    function handle(): HTMLElement {
      return panelElement()!.querySelector<HTMLElement>('.handle')!;
    }

    async function dragBy(distance: number): Promise<void> {
      handle().dispatchEvent(new MouseEvent('pointerdown', { clientY: 640 }));
      handle().dispatchEvent(new MouseEvent('pointermove', { clientY: 640 + distance }));
      await fixture.whenStable();
    }

    async function release(type = 'pointerup'): Promise<void> {
      handle().dispatchEvent(new MouseEvent(type));
      handle().dispatchEvent(new MouseEvent('click', { detail: 1 }));
      await fixture.whenStable();
    }

    it('should follow the finger and expand when released high', async () => {
      await dragBy(-300);
      expect(panelElement()?.style.height).toBe('660px');

      await release();
      expect(panelElement()?.style.height).toBe('');
      expect(panelElement()?.classList).toContain('expanded');
    });

    it('should go back to the low height after a short drag', async () => {
      await dragBy(-100);
      await release();

      expect(panelElement()?.classList).not.toContain('expanded');
    });

    it('should close when dragged down', async () => {
      await dragBy(250);
      await release();

      expect(panelElement()).toBeNull();
    });

    it('should treat a tiny movement as a tap', async () => {
      await dragBy(-3);
      await release();

      expect(panelElement()?.classList).toContain('expanded');
    });
  });

  it('should take the focus when it opens and give it back when it closes', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();

    await open();
    expect(document.activeElement).toBe(panelElement()?.querySelector('h2'));

    panel.close();
    await fixture.whenStable();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
