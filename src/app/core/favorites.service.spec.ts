import { TestBed } from '@angular/core/testing';
import { FAVORITES_KEY, FavoritesService, STORAGE } from './favorites.service';

const photo = { id: '237', author: 'Jane', width: 600, height: 400 };
describe('FavoritesService', () => {
  let data: Map<string, string>;
  let storage: Pick<Storage, 'getItem' | 'setItem'>;
  beforeEach(() => {
    data = new Map();
    storage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: STORAGE, useValue: storage }] });
  });
  function create() {
    return TestBed.runInInjectionContext(() => new FavoritesService());
  }
  it('persists a favorite and restores it in a new instance', () => {
    const store = create();
    store.addFavorite(photo);
    expect(store.photos()).toEqual([photo]);
    expect(create().photos()).toEqual([photo]);
  });
  it('deduplicates additions by stable id', () => {
    const store = create();
    store.addFavorite(photo);
    store.addFavorite({ ...photo, author: 'Changed' });
    expect(store.photos()).toEqual([photo]);
  });
  it('removes a favorite durably', () => {
    data.set(FAVORITES_KEY, JSON.stringify({ version: 1, photos: [photo] }));
    const store = create();
    expect(store.isFavorite('237')).toBe(true);
    store.removeFavorite('237');
    expect(store.isFavorite('237')).toBe(false);
    expect(create().photos()).toEqual([]);
  });
  it.each(['{broken', 'null', '{}', '{"version":2,"photos":[]}', '{"version":1,"photos":"bad"}'])(
    'recovers from malformed storage: %s',
    (value) => {
      data.set(FAVORITES_KEY, value);
      const store = create();
      expect(store.photos()).toEqual([]);
      expect(store.storageError()).toBeTruthy();
    },
  );
  it('validates stored records and deduplicates them', () => {
    data.set(
      FAVORITES_KEY,
      JSON.stringify({
        version: 1,
        photos: [photo, photo, { ...photo, id: '../bad' }, { ...photo, width: 0 }, null],
      }),
    );
    expect(create().photos()).toEqual([photo]);
  });
  it('keeps the current selection usable when persistence fails', () => {
    storage.setItem = () => {
      throw new Error('Quota exceeded');
    };
    const store = create();
    store.addFavorite(photo);
    expect(store.photos()).toEqual([photo]);
    expect(store.storageError()).toBeTruthy();
    storage.setItem = (key, value) => {
      data.set(key, value);
    };
    store.removeFavorite('237');
    expect(store.storageError()).toBeNull();
    expect(create().photos()).toEqual([]);
  });
  it('handles unavailable storage reads', () => {
    storage.getItem = () => {
      throw new Error('Denied');
    };
    const store = create();
    expect(store.photos()).toEqual([]);
    expect(store.storageError()).toBeTruthy();
  });
});
