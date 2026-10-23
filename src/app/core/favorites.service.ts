import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { isPhoto, Photo } from './photo';

export const FAVORITES_KEY = 'photo-library.favorites.v1';
export const STORAGE = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'> | null>('Storage', {
  providedIn: 'root',
  factory: () => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  },
});

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly storage = inject(STORAGE);
  private readonly state = signal<readonly Photo[]>([]);
  private readonly error = signal<string | null>(null);
  readonly photos = this.state.asReadonly();
  readonly storageError = this.error.asReadonly();

  constructor() {
    try {
      if (!this.storage) throw new Error('Unavailable storage');
      const raw = this.storage.getItem(FAVORITES_KEY);
      if (raw === null) return;
      const saved: unknown = JSON.parse(raw);
      if (
        !saved ||
        typeof saved !== 'object' ||
        !('version' in saved) ||
        saved.version !== 1 ||
        !('photos' in saved) ||
        !Array.isArray(saved.photos)
      )
        throw new Error('Invalid favorites');
      const seen = new Set<string>();
      this.state.set(
        saved.photos
          .filter(isPhoto)
          .filter((p) => {
            if (seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          })
          .map((p) => ({ id: p.id, author: p.author, width: p.width, height: p.height })),
      );
      if (this.state().length !== saved.photos.length)
        this.error.set('Some saved favorites could not be restored.');
    } catch {
      this.error.set('Saved favorites could not be read. You can still use this session.');
    }
  }

  isFavorite(id: string): boolean {
    return this.state().some((p) => p.id === id);
  }

  addFavorite(photo: Photo): void {
    if (this.isFavorite(photo.id)) return;
    this.update([...this.state(), { ...photo }]);
  }

  removeFavorite(id: string): void {
    this.update(this.state().filter((p) => p.id !== id));
  }

  private update(photos: readonly Photo[]): void {
    this.state.set(photos);
    try {
      if (!this.storage) throw new Error('Unavailable storage');
      this.storage.setItem(FAVORITES_KEY, JSON.stringify({ version: 1, photos }));
      this.error.set(null);
    } catch {
      this.error.set(
        'Changes are saved only for this session. Browser storage is unavailable or full.',
      );
    }
  }
}
