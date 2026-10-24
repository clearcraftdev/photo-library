import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PhotoCard } from './photo-card';

const photo = { id: '237', author: 'Jane', width: 600, height: 400 };

function render(saved: boolean): HTMLButtonElement {
  TestBed.configureTestingModule({ imports: [PhotoCard], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(PhotoCard);
  fixture.componentRef.setInput('photo', photo);
  fixture.componentRef.setInput('saved', saved);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('button')!;
}

describe('PhotoCard', () => {
  it('names the add action for a photo that is not saved', () => {
    expect(render(false).getAttribute('aria-label')).toBe('Add photo 237 by Jane to favorites');
  });

  it('describes a saved photo without announcing a toggle it does not provide', () => {
    const button = render(true);
    expect(button.getAttribute('aria-label')).toBe('Photo 237 by Jane, saved to favorites');
    expect(button.hasAttribute('aria-pressed')).toBe(false);
  });
});
