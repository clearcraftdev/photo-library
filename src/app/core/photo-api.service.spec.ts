import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PhotoApiService, RANDOM } from './photo-api.service';
import { Photo, photoUrl } from './photo';

const dto = {
  id: '237',
  author: 'Jane',
  width: 600,
  height: 400,
  url: 'https://example.com',
  download_url: 'https://example.com/photo',
};
describe('PhotoApiService', () => {
  let api: PhotoApiService;
  let http: HttpTestingController;
  let random: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.useFakeTimers();
    random = vi.fn(() => 0);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RANDOM, useValue: random },
      ],
    });
    api = TestBed.inject(PhotoApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });
  it.each([
    [0, 200],
    [0.5, 250],
    [0.99999, 300],
  ])('adds a cancellable delay for random %s', (value, ms) => {
    random.mockReturnValue(value);
    let received: readonly Photo[] | undefined;
    api.list(2).subscribe((result) => {
      received = result;
    });
    vi.advanceTimersByTime(ms - 1);
    http.expectNone(() => true);
    expect(received).toBeUndefined();
    vi.advanceTimersByTime(1);
    http.expectOne('https://picsum.photos/v2/list?page=2&limit=12').flush([dto]);
    expect(received).toEqual([{ id: '237', author: 'Jane', width: 600, height: 400 }]);
  });
  it('handles an exhausted catalogue', () => {
    let received: readonly Photo[] | undefined;
    api.list(1).subscribe((v) => {
      received = v;
    });
    vi.advanceTimersByTime(200);
    http.expectOne(() => true).flush([]);
    expect(received).toEqual([]);
  });
  it('retries a transient server error before emitting the page', () => {
    let received: readonly Photo[] | undefined;
    api.list(2).subscribe((v) => {
      received = v;
    });
    vi.advanceTimersByTime(200);
    http.expectOne(() => true).flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    vi.advanceTimersByTime(999);
    http.expectNone(() => true);
    vi.advanceTimersByTime(1);
    http.expectOne('https://picsum.photos/v2/list?page=2&limit=12').flush([dto]);
    expect(received).toEqual([{ id: '237', author: 'Jane', width: 600, height: 400 }]);
  });
  it('propagates network errors for an explicit retry after two automatic retries', () => {
    const error = vi.fn();
    api.list(1).subscribe({ error });
    vi.advanceTimersByTime(200);
    http.expectOne(() => true).flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    vi.advanceTimersByTime(1000);
    http.expectOne(() => true).error(new ProgressEvent('error'));
    vi.advanceTimersByTime(2000);
    expect(error).not.toHaveBeenCalled();
    http.expectOne(() => true).flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    expect(error).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10000);
    http.expectNone(() => true);
  });
  it('does not retry a missing photo', () => {
    const error = vi.fn();
    api.get('86').subscribe({ error });
    vi.advanceTimersByTime(200);
    http.expectOne('https://picsum.photos/id/86/info').flush('Image does not exist', {
      status: 404,
      statusText: 'Not Found',
    });
    expect(error).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10000);
    http.expectNone(() => true);
  });
  it('rejects invalid metadata instead of turning it into an empty page', () => {
    const error = vi.fn();
    api.list(1).subscribe({ error });
    vi.advanceTimersByTime(200);
    http.expectOne(() => true).flush([{ ...dto, id: '../unsafe' }]);
    expect(error).toHaveBeenCalledOnce();
  });
  it('cancels the actual HTTP request when unsubscribed', () => {
    const sub = api.list(1).subscribe();
    vi.advanceTimersByTime(200);
    const request = http.expectOne(() => true);
    sub.unsubscribe();
    expect(request.cancelled).toBe(true);
  });
  it('cancels before the delay without creating an HTTP request', () => {
    const sub = api.list(1).subscribe();
    sub.unsubscribe();
    vi.advanceTimersByTime(300);
    http.expectNone(() => true);
  });
  it('loads stable metadata for a deep link', () => {
    let result: Photo | undefined;
    api.get('237').subscribe((v) => {
      result = v;
    });
    vi.advanceTimersByTime(200);
    http.expectOne('https://picsum.photos/id/237/info').flush(dto);
    expect(result?.id).toBe('237');
  });
  it('uses a bounded size while preserving the original aspect ratio', () => {
    expect(photoUrl({ id: '237', author: 'Jane', width: 3000, height: 2000 }, 1500)).toBe(
      'https://picsum.photos/id/237/1500/1000',
    );
  });
});
