import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Photo, photoUrl } from '../core/photo';
@Component({
  selector: 'app-photo-image',
  templateUrl: './photo-image.html',
  styleUrl: './photo-image.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoImage {
  readonly photo = input.required<Photo>();
  readonly full = input(false);
  protected readonly failedId = signal<string | null>(null);
  protected readonly failed = computed(() => this.failedId() === this.photo().id);
  protected readonly url = computed(() => photoUrl(this.photo(), this.full() ? 1800 : 720));
}
