import '@angular/compiler';
import { createEnvironmentInjector, EnvironmentInjector, Injector } from '@angular/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhotoApiService, RANDOM } from '../../core/photo-api.service';
import { Photo } from '../../core/photo';
import { PhotoFeed } from './photo-feed';

const photo = (id: string): Photo => ({ id, author: `Author ${id}`, width: 600, height: 400 });

describe('PhotoFeed', () => {
  let api: Pick<PhotoApiService, 'list'>;
  let injector: EnvironmentInjector;
  let injectorDestroyedByTest: boolean;
  let random: number;

  beforeEach(() => {
    api = { list: vi.fn(() => of([])) };
    injectorDestroyedByTest = false;
    random = 0;
    injector = createEnvironmentInjector(
      [
        PhotoFeed,
        { provide: PhotoApiService, useValue: api },
        { provide: RANDOM, useValue: () => random },
      ],
      Injector.NULL as EnvironmentInjector,
    );
  });

  afterEach(() => {
    if (!injectorDestroyedByTest) injector.destroy();
  });

  it('loads pages once and deduplicates photos within and across pages', () => {
    const firstPage = new Subject<readonly Photo[]>();
    const secondPage = new Subject<readonly Photo[]>();
    const repeatedPage = new Subject<readonly Photo[]>();
    const emptyPage = new Subject<readonly Photo[]>();
    vi.mocked(api.list)
      .mockReturnValueOnce(firstPage)
      .mockReturnValueOnce(secondPage)
      .mockReturnValueOnce(repeatedPage)
      .mockReturnValueOnce(emptyPage);
    const feed = injector.get(PhotoFeed);

    feed.load();
    feed.load();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenNthCalledWith(1, 1);
    expect(feed.loading()).toBe(true);

    firstPage.next([photo('1'), photo('1'), photo('2')]);
    firstPage.complete();
    expect(feed.photos().map(({ id }) => id)).toEqual(['1', '2']);
    expect(feed.loading()).toBe(false);

    feed.load();
    expect(api.list).toHaveBeenNthCalledWith(2, 2);
    secondPage.next([photo('2'), photo('3'), photo('3')]);
    secondPage.complete();
    expect(feed.photos().map(({ id }) => id)).toEqual(['1', '2', '3']);

    feed.load();
    expect(api.list).toHaveBeenNthCalledWith(3, 3);
    repeatedPage.next([photo('3')]);
    repeatedPage.complete();
    expect(feed.done()).toBe(false);

    feed.load();
    expect(api.list).toHaveBeenNthCalledWith(4, 4);
    emptyPage.next([]);
    emptyPage.complete();
    expect(feed.done()).toBe(true);
    feed.load();
    expect(api.list).toHaveBeenCalledTimes(4);
  });

  it('starts each stream at a random catalogue page', () => {
    random = 0.5;
    const feed = injector.get(PhotoFeed);

    feed.load();

    expect(api.list).toHaveBeenCalledWith(41);
  });

  it('wraps to the first page at the catalogue end and stops before repeating the start page', () => {
    random = 0.025;
    vi.mocked(api.list)
      .mockReturnValueOnce(of([photo('30')]))
      .mockReturnValueOnce(of([]))
      .mockReturnValueOnce(of([photo('1')]))
      .mockReturnValueOnce(of([photo('15')]));
    const feed = injector.get(PhotoFeed);

    for (let i = 0; i < 5; i++) feed.load();
    for (let i = 0; i < 5; i++) feed.load();

    expect(vi.mocked(api.list).mock.calls.map(([page]) => page)).toEqual([3, 4, 1, 2]);
    expect(feed.photos().map(({ id }) => id)).toEqual(['30', '1', '15']);
    expect(feed.done()).toBe(true);
  });

  it('keeps a failed page for explicit retry and blocks automatic retries', () => {
    vi.mocked(api.list)
      .mockReturnValueOnce(throwError(() => new Error('Network unavailable')))
      .mockReturnValueOnce(of([photo('8')]));
    const feed = injector.get(PhotoFeed);

    feed.load();
    expect(feed.error()).toBe('Network unavailable');
    expect(feed.loading()).toBe(false);
    feed.load();
    expect(api.list).toHaveBeenCalledTimes(1);

    feed.retry();
    expect(feed.error()).toBeNull();
    expect(api.list).toHaveBeenNthCalledWith(2, 1);
    expect(feed.photos().map(({ id }) => id)).toEqual(['8']);
  });

  it('cancels an active request when the feed is destroyed', () => {
    const active = new Subject<readonly Photo[]>();
    const unsubscribed = vi.fn();
    const request = new Observable<readonly Photo[]>((subscriber) => {
      const subscription = active.subscribe(subscriber);
      return () => {
        unsubscribed();
        subscription.unsubscribe();
      };
    });
    vi.mocked(api.list).mockReturnValue(request);
    const feed = injector.get(PhotoFeed);

    feed.load();
    injector.destroy();
    injectorDestroyedByTest = true;

    expect(unsubscribed).toHaveBeenCalledOnce();
  });
});
