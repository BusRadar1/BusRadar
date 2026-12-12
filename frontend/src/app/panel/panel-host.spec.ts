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
});
