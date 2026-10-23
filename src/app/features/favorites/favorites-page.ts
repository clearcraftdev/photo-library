import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { FavoritesService } from '../../core/favorites.service';
import { PhotoGrid } from '../../shared/photo-grid';
@Component({
  selector: 'app-favorites-page',
  imports: [PhotoGrid, RouterLink, MatButtonModule],
  templateUrl: './favorites-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FavoritesPage {
  protected readonly favorites = inject(FavoritesService);
}
