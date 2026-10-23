import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { App } from './app';
import { routes } from './app.routes';
import { FavoritesService, STORAGE } from './core/favorites.service';
import { PhotoApiService } from './core/photo-api.service';
import { Photo } from './core/photo';
const photo = { id: '237', author: 'Jane', width: 600, height: 400 };
describe('Photo library routes and interactions', () => {
  let fixture: ComponentFixture<App>;
  let router: Router;
  let favorites: FavoritesService;
  let api: { list: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const query = (selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
  beforeEach(() => {
    api = { list: vi.fn(() => of([photo])), get: vi.fn(() => of(photo)) };
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        { provide: STORAGE, useValue: null },
        { provide: PhotoApiService, useValue: api },
      ],
    });
    fixture = TestBed.createComponent(App);
    router = TestBed.inject(Router);
    favorites = TestBed.inject(FavoritesService);
  });
  async function visit(url: string) {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }
  it('adds a photo on the root route without navigating away', async () => {
    await visit('/');
    query('button[aria-label="Add photo 237 by Jane to favorites"]')?.click();
    await fixture.whenStable();
    expect(favorites.isFavorite('237')).toBe(true);
    expect(router.url).toBe('/');
  });
  it('shows a useful empty favorites screen', async () => {
    await visit('/favorites');
    expect(text()).toContain('No favorites yet');
    expect(query('nav a[aria-current="page"]')?.textContent).toContain('Favorites');
  });
  it('opens saved photo details from favorites and removes the photo', async () => {
    favorites.addFavorite(photo);
    await visit('/favorites');
    query('a[href="/photos/237"]')?.click();
    await fixture.whenStable();
    expect(router.url).toBe('/photos/237');
    expect(query('nav a[aria-current="page"]')?.textContent).toContain('Favorites');
    expect(query('app-photo-details-page img')?.getAttribute('src')).toContain('/id/237/');
    query('button[data-action="remove"]')?.click();
    await fixture.whenStable();
    expect(favorites.photos()).toEqual([]);
    expect(router.url).toBe('/favorites');
    expect(text()).toContain('No favorites yet');
  });
  it('opens a deep link using metadata when it is not saved', async () => {
    await visit('/photos/237');
    expect(query('app-photo-details-page img')?.getAttribute('src')).toContain('/id/237/');
    expect(text()).toContain('Jane');
  });
  it('shows a not-found fallback for unknown ids', async () => {
    api.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await visit('/photos/999999');
    expect(text()).toContain('Photo not found');
    expect(query('app-header')).not.toBeNull();
  });
  it('can retry a detail network error', async () => {
    api.get.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })));
    await visit('/photos/237');
    expect(text()).toContain('Could not load this photo');
    query('button[data-action="retry"]')?.click();
    await fixture.whenStable();
    expect(text()).toContain('Jane');
  });
  it('cancels stale details when navigating to another id', async () => {
    const old = new Subject<Photo>();
    api.get.mockReturnValueOnce(old);
    await visit('/photos/1');
    await visit('/photos/237');
    old.next({ ...photo, id: '1', author: 'Stale' });
    await fixture.whenStable();
    expect(text()).toContain('Jane');
    expect(text()).not.toContain('Stale');
    expect(old.observed).toBe(false);
  });
  it('redirects an unknown route to Photos', async () => {
    await visit('/missing');
    expect(router.url).toBe('/');
  });
});
