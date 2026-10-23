import {
  afterNextRender,
  Directive,
  ElementRef,
  EventEmitter,
  inject,
  Injector,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';

@Directive({ selector: '[appInfiniteScroll]', standalone: true })
export class InfiniteScroll implements OnChanges, OnDestroy, OnInit {
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly observer: IntersectionObserver | null;
  private armed = false;
  private destroyed = false;

  @Input() disabled = false;
  @Output() readonly reached = new EventEmitter<void>();

  constructor() {
    this.observer =
      typeof globalThis.IntersectionObserver === 'function'
        ? new globalThis.IntersectionObserver((entries) => this.onEntries(entries), {
            rootMargin: '300px',
          })
        : null;
  }

  ngOnInit(): void {
    this.scheduleObserve();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['disabled']) return;
    if (this.disabled) {
      this.armed = false;
      this.observer?.disconnect();
    } else if (!changes['disabled'].firstChange) {
      this.scheduleObserve();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.armed = false;
    this.observer?.disconnect();
  }

  private onEntries(entries: IntersectionObserverEntry[]): void {
    const sentinel = this.element.nativeElement;
    if (
      this.destroyed ||
      this.disabled ||
      !this.armed ||
      !entries.some((entry) => entry.target === sentinel && entry.isIntersecting)
    ) {
      return;
    }
    this.armed = false;
    this.observer?.unobserve(sentinel);
    this.reached.emit();
  }

  private scheduleObserve(): void {
    const observer = this.observer;
    if (!observer || this.disabled || this.destroyed) return;
    afterNextRender(
      () => {
        if (this.destroyed || this.disabled) return;
        this.armed = true;
        observer.observe(this.element.nativeElement);
      },
      { injector: this.injector },
    );
  }
}
