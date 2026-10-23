import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Photo } from '../../core/photo';
import { PhotoApiService } from '../../core/photo-api.service';
import { EMPTY, catchError, exhaustMap, finalize, Subject, tap } from 'rxjs';

@Injectable()
export class PhotoFeed {
  private readonly api = inject(PhotoApiService);
  private readonly requests = new Subject<void>();
  private readonly photosState = signal<readonly Photo[]>([]);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<string | null>(null);
  private readonly doneState = signal(false);
  private page = 1;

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
    this.page += 1;
    if (page.length === 0) this.doneState.set(true);
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error && error.message.trim()
      ? error.message
      : 'Unable to load photos.';
  }
}
