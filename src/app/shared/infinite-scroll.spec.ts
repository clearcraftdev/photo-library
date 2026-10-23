// @vitest-environment jsdom
import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InfiniteScroll } from './infinite-scroll';

class FakeIntersectionObserver {
  static readonly instances: FakeIntersectionObserver[] = [];

  readonly root: Element | Document | null = null;
  readonly rootMargin: string;
  readonly thresholds: readonly number[] = [];
  readonly observe = vi.fn<(target: Element) => void>();
  readonly unobserve = vi.fn<(target: Element) => void>();
  readonly disconnect = vi.fn<() => void>();

  constructor(
    private readonly callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.rootMargin = options?.rootMargin ?? '';
    FakeIntersectionObserver.instances.push(this);
  }

  intersect(target: Element, isIntersecting: boolean): void {
    this.callback(
      [{ target, isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

@Component({
  standalone: true,
  imports: [InfiniteScroll],
  template: '<div appInfiniteScroll [disabled]="disabled()" (reached)="onReached()"></div>',
})
class TestHost {
  disabled = signal(false);
  reachedCount = 0;

  onReached(): void {
    this.reachedCount += 1;
  }
}

describe('InfiniteScroll', () => {
  beforeAll(() => {
    const testBed = getTestBed();
    if (!testBed.platform) {
      testBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    }
  });

  beforeEach(() => {
    FakeIntersectionObserver.instances.length = 0;
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('emits when the observed sentinel intersects', async () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const observer = FakeIntersectionObserver.instances[0];
    const sentinel = observer.observe.mock.calls[0][0];

    expect(observer.rootMargin).toBe('300px');
    observer.intersect(sentinel, false);
    expect(fixture.componentInstance.reachedCount).toBe(0);
    observer.intersect(sentinel, true);
    expect(fixture.componentInstance.reachedCount).toBe(1);
    observer.intersect(sentinel, true);
    expect(fixture.componentInstance.reachedCount).toBe(1);
  });

  it('disconnects while disabled and reobserves after it is enabled', async () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const observer = FakeIntersectionObserver.instances[0];
    const sentinel = fixture.nativeElement.querySelector('div') as Element;
    expect(observer.observe).toHaveBeenCalledTimes(1);

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    observer.intersect(sentinel, true);
    expect(fixture.componentInstance.reachedCount).toBe(0);

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(observer.observe).toHaveBeenCalledTimes(2);
    observer.intersect(sentinel, true);
    expect(fixture.componentInstance.reachedCount).toBe(1);

    fixture.destroy();
    expect(observer.disconnect).toHaveBeenCalledTimes(2);
  });

  it('does not fail when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const fixture = TestBed.createComponent(TestHost);

    expect(() => fixture.detectChanges()).not.toThrow();
    await fixture.whenStable();
    expect(fixture.componentInstance.reachedCount).toBe(0);
  });
});
