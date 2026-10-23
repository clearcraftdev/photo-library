import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Photo } from '../core/photo';
import { PhotoCard } from './photo-card';
@Component({
  selector: 'app-photo-grid',
  imports: [PhotoCard],
  templateUrl: './photo-grid.html',
  styleUrl: './photo-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoGrid {
  readonly photos = input.required<readonly Photo[]>();
  readonly savedIds = input<ReadonlySet<string>>(new Set());
  readonly detailsLinks = input(false);
  readonly selected = output<Photo>();
}
