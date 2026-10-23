import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { FavoritesService } from '../../core/favorites.service';
import { Photo } from '../../core/photo';
import { PhotoGrid } from '../../shared/photo-grid';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { InfiniteScroll } from '../../shared/infinite-scroll';
import { PhotoFeed } from './photo-feed';
@Component({
  selector: 'app-photos-page',
  imports: [PhotoGrid, LoadingIndicator, InfiniteScroll, MatButtonModule],
  providers: [PhotoFeed],
  templateUrl: './photos-page.html',
  styleUrl: './photos-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotosPage implements OnInit {
  protected readonly feed = inject(PhotoFeed);
  private readonly favorites = inject(FavoritesService);
  protected readonly savedIds = computed(() => new Set(this.favorites.photos().map((p) => p.id)));
  protected readonly announcement = signal('');
  ngOnInit(): void {
    this.feed.load();
  }
  protected save(photo: Photo): void {
    const alreadySaved = this.favorites.isFavorite(photo.id);
    this.favorites.addFavorite(photo);
    this.announcement.set(
      alreadySaved
        ? `Photo ${photo.id} is already in favorites.`
        : `Photo ${photo.id} saved to favorites.`,
    );
  }
}
