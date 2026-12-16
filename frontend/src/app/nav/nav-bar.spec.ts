import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NavBar } from './nav-bar';

@Component({ template: '' })
class Blank {}

describe('NavBar', () => {
  let fixture: ComponentFixture<NavBar>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavBar],
      providers: [
        // The real stats and rankings views arrive with #70; here the paths only need to exist.
        provideRouter([
          { path: '', component: Blank },
          { path: 'stats', component: Blank },
          { path: 'rankings', component: Blank },
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(NavBar);
    await navigate('/');
  });

  async function navigate(url: string): Promise<void> {
    await router.navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function links(): readonly HTMLAnchorElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('a.item'));
  }

  function activeLabel(): string | undefined {
    return links()
      .find((link) => link.getAttribute('aria-current') === 'page')
      ?.textContent?.trim();
  }

  it('should show the three items in order, each with a label and an icon', () => {
    expect(links().map((link) => link.textContent?.trim())).toEqual([
      'Mapa',
      'Statystyki',
      'Rankingi',
    ]);
    for (const link of links()) {
      expect(link.querySelector('app-icon svg')).toBeTruthy();
    }
  });

  it('should give every item an accessible name and a path to follow', () => {
    for (const link of links()) {
      // The icon is aria-hidden, so the visible label is what a screen reader announces.
      expect(link.textContent?.trim()).toBeTruthy();
      expect(link.getAttribute('href')).toBeTruthy();
    }
  });

  it('should mark the map as the current page on the empty path', () => {
    expect(activeLabel()).toBe('Mapa');
    expect(links().filter((link) => link.classList.contains('item--active'))).toHaveLength(1);
  });

  it('should move the highlight to the view the user opened', async () => {
    await navigate('/rankings');

    expect(activeLabel()).toBe('Rankingi');
    expect(links()[0].getAttribute('aria-current')).toBeNull();
  });

  it('should keep the map current while the line filter is in the URL', async () => {
    await navigate('/?lines=8,122');

    // The highlight follows the path; a query parameter is not another page.
    expect(activeLabel()).toBe('Mapa');
  });

  it('should carry the line filter over to the view the user opens', async () => {
    await navigate('/?lines=8,122');

    links()[1].click();
    await fixture.whenStable();

    expect(router.url).toBe('/stats?lines=8,122');
  });

  it('should name the bar for screen readers and keep the account place empty', () => {
    const bar = fixture.nativeElement.querySelector('nav');

    expect(bar.getAttribute('aria-label')).toBe('Nawigacja główna');
    // The place is reserved so that adding the account entry later moves nothing else.
    expect(fixture.nativeElement.querySelector('.account')?.children).toHaveLength(0);
  });
});
