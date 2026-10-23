import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  distinctUntilChanged,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { FavoritesService } from '../../core/favorites.service';
import { PhotoApiService } from '../../core/photo-api.service';
import { Photo } from '../../core/photo';
import { PhotoImage } from '../../shared/photo-image';
import { LoadingIndicator } from '../../shared/loading-indicator';

type DetailState =
  { kind: 'loading' | 'missing' | 'error'; photo?: never } | { kind: 'ready'; photo: Photo };
@Component({
  selector: 'app-photo-details-page',
  imports: [RouterLink, MatButtonModule, PhotoImage, LoadingIndicator],
  templateUrl: './photo-details-page.html',
  styleUrl: './photo-details-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoDetailsPage {
  protected readonly favorites = inject(FavoritesService);
  private readonly api = inject(PhotoApiService);
  private readonly router = inject(Router);
  private readonly retryRequest = new Subject<void>();
  protected readonly state = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      distinctUntilChanged(),
      switchMap((id) =>
        this.retryRequest.pipe(
          startWith(undefined),
          switchMap(() => this.load(id)),
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } as DetailState },
  );

  protected retry(): void {
    this.retryRequest.next();
  }
  protected remove(id: string): void {
    this.favorites.removeFavorite(id);
    void this.router.navigateByUrl('/favorites');
  }

  private load(id: string): Observable<DetailState> {
    if (!/^\d{1,10}$/.test(id)) return of({ kind: 'missing' });
    const saved = this.favorites.photos().find((photo) => photo.id === id);
    return (saved ? of(saved) : this.api.get(id)).pipe(
      map((photo) => ({ kind: 'ready' as const, photo })),
      catchError((error: unknown) =>
        of<DetailState>({
          kind: error instanceof HttpErrorResponse && error.status === 404 ? 'missing' : 'error',
        }),
      ),
      startWith<DetailState>({ kind: 'loading' }),
    );
  }
}
