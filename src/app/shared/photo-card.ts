import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatRippleModule } from '@angular/material/core';
import { Photo } from '../core/photo';
import { PhotoImage } from './photo-image';
@Component({
  selector: 'app-photo-card',
  imports: [RouterLink, MatRippleModule, PhotoImage],
  templateUrl: './photo-card.html',
  styleUrl: './photo-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoCard {
  readonly photo = input.required<Photo>();
  readonly saved = input(false);
  readonly detailsLink = input(false);
  readonly selected = output<Photo>();
}
