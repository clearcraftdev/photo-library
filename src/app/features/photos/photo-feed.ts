import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Photo } from '../../core/photo';
import { PhotoApiService, RANDOM } from '../../core/photo-api.service';
import { EMPTY, catchError, exhaustMap, finalize, Subject, tap } from 'rxjs';

// Picsum lists more than 1,000 photos (over 80 pages of 12); a random start in this range
// gives each visit a different stream, and wrapping to page 1 keeps the whole catalogue reachable.
export const RANDOM_START_PAGES = 80;

@Injectable()
export class PhotoFeed {
  private readonly api = inject(PhotoApiService);
  private readonly requests = new Subject<void>();
  private readonly photosState = signal<readonly Photo[]>([]);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly doneState = signal(false);
  private readonly startPage = 1 + Math.floor(inject(RANDOM)() * RANDOM_START_PAGES);
  private page = this.startPage;
  private wrapped = false;

  readonly photos = this.photosState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly done = this.doneState.asReadonly();

  constructor() {
    this.requests
      .pipe(
        exhaustMap(() =>
          this.api.list(this.page).pipe(
            tap((page) => this.acceptPage(page)),
            catchError((error: unknown) => {
              this.errorState.set(this.errorMessage(error));
              return EMPTY;
            }),
            finalize(() => this.loadingState.set(false)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  load(): void {
    if (this.loadingState() || this.errorState() !== null || this.doneState()) return;
    this.loadingState.set(true);
    this.requests.next();
  }

  retry(): void {
    if (this.errorState() === null || this.loadingState() || this.doneState()) return;
    this.errorState.set(null);
    this.load();
  }

  private acceptPage(page: readonly Photo[]): void {
    const seen = new Set(this.photosState().map(({ id }) => id));
    const additions: Photo[] = [];
    for (const photo of page) {
      if (seen.has(photo.id)) continue;
      seen.add(photo.id);
      additions.push(photo);
    }
    if (additions.length > 0) {
      this.photosState.update((photos) => [...photos, ...additions]);
    }
    if (page.length === 0 && !this.wrapped && this.startPage > 1) {
      this.wrapped = true;
      this.page = 1;
    } else if (page.length === 0) {
      this.doneState.set(true);
    } else {
      this.page += 1;
      if (this.wrapped && this.page >= this.startPage) this.doneState.set(true);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error && error.message.trim()
      ? error.message
      : 'Unable to load photos.';
  }
}
