import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type PanelContent, PanelService } from './panel-service';

@Component({ template: '' })
class Details {}

describe('PanelService', () => {
  const details: PanelContent = { title: 'Details', component: Details };
  let panel: PanelService;

  beforeEach(() => {
    panel = TestBed.inject(PanelService);
  });

  it('should start closed', () => {
    expect(panel.content()).toBeNull();
  });

  it('should hold the opened content until it is closed', () => {
    panel.open(details);
    expect(panel.content()).toBe(details);

    panel.close();
    expect(panel.content()).toBeNull();
  });

  it('should replace the old content when something else is opened', () => {
    const filter: PanelContent = { title: 'Filter', component: Details, inputs: { lines: ['8'] } };
    panel.open(details);

    panel.open(filter);

    expect(panel.content()).toBe(filter);
  });
});
