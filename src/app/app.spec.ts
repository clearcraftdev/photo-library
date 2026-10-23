import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('Application shell', () => {
  it('always exposes both navigation links and a main content landmark', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('nav a[href="/"]')?.textContent).toContain('Photos');
    expect(element.querySelector('nav a[href="/favorites"]')?.textContent).toContain('Favorites');
    expect(element.querySelector('main')).not.toBeNull();
  });
});
