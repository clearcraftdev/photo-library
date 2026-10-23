import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, switchMap, throwError, timeout } from 'rxjs';
import { isPhoto, Photo } from './photo';
import { RANDOM, SimulatedLatency } from './simulated-latency';
export { RANDOM } from './simulated-latency';

function parsePhoto(value: unknown): Photo {
  if (!isPhoto(value)) throw new Error('Invalid photo metadata');
  return { id: value.id, author: value.author, width: value.width, height: value.height };
}

@Injectable({ providedIn: 'root' })
export class PhotoApiService {
  private readonly http = inject(HttpClient);
  private readonly latency = inject(SimulatedLatency);
  private readonly random = inject(RANDOM);

  list(page: number): Observable<readonly Photo[]> {
    return this.request(`https://picsum.photos/v2/list?page=${page}&limit=12`).pipe(
      map((value) => {
        if (!Array.isArray(value)) throw new Error('Invalid photo list');
        const photos = value.map(parsePhoto);
        // Shuffle within each page; page order remains stable so no catalogue entries are skipped.
        for (let i = photos.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [photos[i], photos[j]] = [photos[j], photos[i]];
        }
        return photos;
      }),
    );
  }

  get(id: string): Observable<Photo> {
    if (!/^\d{1,10}$/.test(id)) return throwError(() => new Error('Invalid photo id'));
    return this.request(`https://picsum.photos/id/${id}/info`).pipe(map(parsePhoto));
  }

  private request(url: string): Observable<unknown> {
    return this.latency
      .wait()
      .pipe(switchMap(() => this.http.get<unknown>(url).pipe(timeout(15000))));
  }
}
